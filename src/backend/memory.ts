// Remembered screens: the last live answer of a few reads (the household, Plan, the Library,
// Shopping), kept on this device for the account that saw it. A cold open then draws the person's
// own screen while the token, the socket and the live reads are still on their way, the way the
// iPhone app paints its Library and Plan from disk (CookbookSnapshotStore, the Plan's widget
// snapshot). A remembered answer is paint-only: the live answer replaces it the moment it arrives,
// and a write asked for meanwhile waits for that (`settled`, read by the action runner). Everything
// kept is wiped when the session ends or another account signs in here (native's LocalCacheReset).
// docs/decisions/2026-11-29-remembered-screens.md
import type { AuthPort } from "./auth-port"
import { type Clock, realClock } from "./clock"
import { attempt, type MemoryStorage, shelf } from "./memory-shelf"

export { MEMORY_ENTRIES, MEMORY_ENTRY_CHARS, type MemoryStorage } from "./memory-shelf"

/** A burst of live updates is written once, this long after the first. */
export const MEMORY_WRITE_MS = 1000
/** A write waits at most this long for a remembered screen to go live, then runs anyway. */
export const SETTLE_CAP_MS = 8000

export interface ScreenMemory {
	/** The answer last kept for `key` by the signed-in account, if any. */
	recall(key: string): { raw: unknown } | undefined
	/** Keeps a live answer for the signed-in account (written shortly after, off the hot path). */
	keep(key: string, raw: unknown): void
	/** Keeps a screen's picture (shell/last-screen.ts) at once, with the answers still waiting: the
	 *  page may be about to go. False when it could not be kept. */
	keepPicture(screen: string, picture: unknown): boolean
	dropPicture(screen: string): void
	/** Calls `listener` when a live answer is not what this device remembered for it. */
	onChange(listener: () => void): () => void
	/** A remembered answer is on screen; call the returned function once it is replaced or let go. */
	showing(): () => void
	/** Resolves when no remembered answer is on screen, or after SETTLE_CAP_MS. */
	settled(): Promise<void>
}

/** How many remembered answers are on screen, and who waits for there to be none. */
function onScreen(clock: Clock): Pick<ScreenMemory, "showing" | "settled"> {
	let shown = 0
	const waiters = new Set<() => void>()
	return {
		showing() {
			shown++
			let done = false
			return () => {
				if (done) return
				done = true
				shown--
				if (shown === 0) for (const waiter of [...waiters]) waiter()
			}
		},
		settled() {
			if (shown === 0) return Promise.resolve()
			return new Promise<void>((resolve) => {
				const finish = () => {
					waiters.delete(finish)
					cancel()
					resolve()
				}
				const cancel = clock.after(SETTLE_CAP_MS, finish)
				waiters.add(finish)
			})
		},
	}
}

export function createScreenMemory(options: {
	auth: Pick<AuthPort, "getSnapshot" | "subscribe">
	storage: MemoryStorage | undefined
	clock?: Clock
}): ScreenMemory {
	const { auth } = options
	const clock = options.clock ?? realClock
	const kept = options.storage ? shelf(options.storage) : undefined
	/** Answers waiting to be written, and the account they belong to. */
	const pending = new Map<string, unknown>()
	let pendingOwner: string | undefined
	let cancelWrite: (() => void) | undefined
	const listeners = new Set<() => void>()

	const account = () => {
		const session = auth.getSnapshot()
		return session.status === "signedIn" ? session.user.id : undefined
	}
	/** Whose screens are drawn: the signed-in account, or, while a presumed session answers, the
	 *  account that kept them. Answers are kept only for a session that has answered. */
	const drawnFor = () => {
		const session = auth.getSnapshot()
		return session.status === "loading" ? session.presumed : account()
	}
	const wipe = () => {
		pending.clear()
		cancelWrite?.()
		cancelWrite = undefined
		kept?.wipe()
	}
	const flush = () => {
		cancelWrite = undefined
		const answers = [...pending]
		pending.clear()
		const owner = account()
		if (kept && owner && owner === pendingOwner && kept.write(owner, answers, clock.now()))
			for (const listener of [...listeners]) listener()
	}

	// The session ends, or another account signs in on this device: nothing of the last one stays.
	auth.subscribe(() => {
		const session = auth.getSnapshot()
		if (session.status === "signedOut") wipe()
		else if (session.status === "signedIn") {
			const owner = kept?.owner()
			if (owner !== undefined && owner !== session.user.id) wipe()
		}
	})

	return {
		recall(key) {
			const owner = drawnFor()
			if (!owner) return undefined
			if (owner === pendingOwner && pending.has(key)) return { raw: pending.get(key) }
			return kept?.owner() === owner ? kept.read(key) : undefined
		},
		keep(key, raw) {
			const owner = account()
			if (!kept || !owner) return
			if (owner !== pendingOwner) pending.clear()
			pendingOwner = owner
			pending.set(key, raw)
			cancelWrite ??= clock.after(MEMORY_WRITE_MS, flush)
		},
		keepPicture(screen, picture) {
			const owner = account()
			if (!kept || !owner) return false
			cancelWrite?.()
			flush()
			return kept.putPicture(owner, screen, picture)
		},
		dropPicture: (screen) => kept?.dropPicture(screen),
		onChange(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		...onScreen(clock),
	}
}

/**
 * One query's remembered answer as its observer uses it: the kept answer, parsed (none if this
 * version no longer reads its shape), held on screen while watched, and dropped for good at the
 * first live answer or error, which is kept in its place.
 */
export function rememberedRead<T>(
	memory: ScreenMemory | undefined,
	key: string,
	spec: { parse(raw: unknown): T; remember?: boolean } | "skip",
) {
	const keeps = spec !== "skip" && spec.remember === true && memory !== undefined
	const recall = (): { data: T } | undefined => {
		const raw = keeps ? memory.recall(key) : undefined
		try {
			return raw && keeps ? { data: spec.parse(raw.raw) } : undefined
		} catch {
			return undefined // kept by an older version, in a shape this one no longer reads
		}
	}
	let recalled = recall()
	let answered = false
	let release: (() => void) | undefined
	const settle = () => {
		release?.()
		release = undefined
	}
	return {
		/** The remembered answer while no live one has come; the same object until it changes. */
		current: () => recalled,
		watch() {
			// Watched again after a while unwatched (a kept screen whose hold ran out): what it last
			// showed stands in again until the live answer comes back.
			if (answered) recalled = recall()
			answered = false
			if (recalled && memory) release ??= memory.showing()
			return settle
		},
		/** A live answer (or, with `undefined`, an error) arrived. */
		live(value: unknown) {
			recalled = undefined
			answered = true
			settle()
			if (keeps && value !== undefined) memory.keep(key, value)
		},
	}
}

/**
 * The account that kept screens on this device and has not signed out since, if any: a hint, read
 * before the session answers, that this browser most likely still holds its session.
 */
export function rememberedAccount(
	storage: Pick<Storage, "getItem"> | undefined,
): string | undefined {
	return attempt(() => shelf(storage as MemoryStorage).owner(), undefined)
}

const memories = new WeakMap<object, ScreenMemory>()

/** The one memory of a runtime (its auth, this browser's storage); none in a browser without it. */
export function memoryFor(runtime: { auth: AuthPort; clock: Clock }): ScreenMemory {
	let memory = memories.get(runtime)
	if (!memory) {
		const storage = attempt(
			() => (typeof window === "undefined" ? undefined : window.localStorage),
			undefined,
		)
		memory = createScreenMemory({ auth: runtime.auth, storage, clock: runtime.clock })
		memories.set(runtime, memory)
	}
	return memory
}
