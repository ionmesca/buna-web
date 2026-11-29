// A tab left open across a deploy asks for code files that are gone (route-error-copy.ts). When an
// action's own code cannot load for that reason (the runner's `updated` host), a navigation a
// person asked for (Cook, say: it writes nothing) reloads the page into the new version and runs
// again there, so the tap still lands where it meant to. Anything else keeps what is on screen and
// says Buna has been updated, with Reload (LoadTrouble.tsx). One reload per half minute: if the new
// version cannot load the code either, the line says so instead of reloading again.
import type { Runner, UpdatedRun } from "@/actions"
import type { ScreenContextStore } from "@/context"

const KEY = "buna.shell.resume-after-update"
/** How long a reload's run waits to be taken up, and how long before another reload may happen. */
const FRESH_MS = 30_000
/** How long a resumed run waits for its screen (the Read page Cook starts from) to draw. */
const WAIT_MS = 10_000
const RESUMABLE_SOURCES = new Set<UpdatedRun["source"]>(["pointer", "keyboard", "palette", "plus"])

interface Saved {
	name: string
	input: Record<string, unknown>
	source: UpdatedRun["source"]
	at: number
}

export interface UpdateHostDeps {
	/** Says Buna has been updated, with Reload, and leaves the screen as it is. */
	announce(): void
	reload?: () => void
	storage?: () => Storage | undefined
	now?: () => number
	online?: () => boolean
}

function readSaved(storage: Storage | undefined): Saved | undefined {
	try {
		const raw = JSON.parse(storage?.getItem(KEY) ?? "null") as unknown
		if (!raw || typeof raw !== "object") return undefined
		const saved = raw as Partial<Saved>
		if (typeof saved.name !== "string" || typeof saved.at !== "number") return undefined
		if (!saved.input || typeof saved.input !== "object") return undefined
		if (!RESUMABLE_SOURCES.has(saved.source as UpdatedRun["source"])) return undefined
		return saved as Saved
	} catch {
		return undefined
	}
}

export function createUpdateHost(deps: UpdateHostDeps) {
	const storage = deps.storage ?? sessionStore
	const now = deps.now ?? Date.now
	const reload = deps.reload ?? (() => window.location.reload())
	const online = deps.online ?? (() => navigator.onLine)
	return {
		/** The runner's `updated` host. Offline, a missing file is the connection's doing: false. */
		updated(run: UpdatedRun): boolean {
			if (!online()) return false
			const store = storage()
			const last = lastReload(store)
			const reloadedJustNow = last !== undefined && now() - last.at < FRESH_MS
			if (run.def.effect !== "navigate" || !RESUMABLE_SOURCES.has(run.source) || reloadedJustNow) {
				deps.announce()
				return true
			}
			try {
				const saved: Saved = { name: run.def.name, input: run.input, source: run.source, at: now() }
				store?.setItem(KEY, JSON.stringify(saved))
			} catch {
				// No storage: the reload still brings the new version; the person taps again.
			}
			reload()
			return true
		},
		/** At boot: runs the navigation a reload was for, once its screen can take it. */
		resume(runner: Runner, screen: ScreenContextStore): void {
			const store = storage()
			const saved = readSaved(store)
			if (!saved) return
			try {
				// Kept as the time of the last reload, so a second failure does not reload again.
				store?.setItem(KEY, JSON.stringify({ at: saved.at }))
			} catch {}
			if (now() - saved.at >= FRESH_MS) return
			const def = runner.registry.get(saved.name)
			if (def?.effect !== "navigate") return
			const ready = () => !def.available || def.available({ screen })
			const go = () => void runner.run(saved.name, saved.input, { source: saved.source })
			if (ready()) {
				go()
				return
			}
			let stop = () => {}
			const timer = setTimeout(() => stop(), WAIT_MS)
			stop = screen.subscribe(() => {
				if (!ready()) return
				clearTimeout(timer)
				stop()
				go()
			})
		},
	}
}

/** The tab's session storage, or none where reading it throws (blocked site data). */
function sessionStore(): Storage | undefined {
	try {
		return globalThis.sessionStorage
	} catch {
		return undefined
	}
}

function lastReload(storage: Storage | undefined): { at: number } | undefined {
	try {
		const raw = JSON.parse(storage?.getItem(KEY) ?? "null") as { at?: unknown } | null
		return typeof raw?.at === "number" ? { at: raw.at } : undefined
	} catch {
		return undefined
	}
}
