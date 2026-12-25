// The session as the app reads it: better-auth's session atom turned into a Session, held in one
// store with one subscription. A failed read that is the network's fault, not the server saying
// "nobody is signed in", is retried before anyone is sent to sign in (component issue #408).

export interface SessionUser {
	id: string
	name: string
	email: string
}

export type Session =
	/**
	 * `presumed`: the account that kept its screens on this device and has not signed out since, so
	 * this open most likely holds its session. The app draws its screens while the session answers.
	 */
	| { status: "loading"; socialReturn?: "verifying"; presumed?: string }
	| { status: "signedOut"; socialReturn?: "failed" }
	| { status: "signedIn"; user: SessionUser }

const record = (v: unknown): Record<string, unknown> | undefined =>
	v && typeof v === "object" ? (v as Record<string, unknown>) : undefined

/** better-auth's session atom value → the app's Session. */
export function sessionFrom(value: { data?: unknown; isPending?: boolean } | undefined): Session {
	const user = record(record(value?.data)?.user)
	if (user && typeof user.id === "string")
		return {
			status: "signedIn",
			user: { id: user.id, name: String(user.name ?? ""), email: String(user.email ?? "") },
		}
	return value?.isPending ? { status: "loading" } : { status: "signedOut" }
}

/**
 * Whether a read with no session failed for a reason worth trying again: no answer at all, a
 * timeout, a rate limit or a server error. A 401 or a clean empty answer is a real "signed out".
 */
export function transientFailure(value: { data?: unknown; error?: unknown } | undefined): boolean {
	if (!value?.error || value.data) return false
	const status = record(value.error)?.status
	if (typeof status !== "number" || status === 0) return true
	return status === 408 || status === 429 || status >= 500
}

/** Waits before each retry of a failed session read; once they run out, the person is signed out. */
export const SESSION_RETRY_MS = [1_000, 3_000, 8_000] as const

/** better-auth's session atom, as far as the store reads it (a nanostores atom). */
export interface SessionAtom {
	get(): {
		data?: unknown
		error?: unknown
		isPending?: boolean
		isRefetching?: boolean
		refetch?: () => Promise<unknown> | undefined
	}
	/** Calls the listener at once and on every change; returns the unsubscribe. */
	subscribe(listener: () => void): () => void
}

// "dropped": a return this tab didn't start was ignored; if nobody is signed in, it reads as failed.
type Override = "verifying" | "failed" | "dropped" | undefined

/**
 * The session as a store: one subscription to the atom while anyone listens, one shared snapshot,
 * and every listener told when it changes. Unobserved reads stay current during lazy route loading.
 */
export function sessionStore(atom: SessionAtom, open: { presumed?: string } = {}) {
	let override: Override
	/** Holds only until the first answer: a later sign-in is never presumed. */
	let presumed = open.presumed
	let retries = 0
	let retryTimer: ReturnType<typeof setTimeout> | undefined
	const listeners = new Set<() => void>()
	let stop: (() => void) | undefined

	const fromAtom = (): Session => {
		const value = atom.get()
		const session = sessionFrom(value)
		if (session.status !== "signedOut" || !transientFailure(value)) {
			if (!value.isPending && !value.isRefetching) retries = 0
			return session
		}
		// A presumed open is showing the person's screens: the network failing is no reason to take
		// them away and sign them out, so it keeps asking at the longest wait.
		if (retries >= SESSION_RETRY_MS.length && !presumed) return session
		if (!retryTimer)
			retryTimer = setTimeout(
				() => {
					retryTimer = undefined
					retries += 1
					void atom.get().refetch?.()
				},
				SESSION_RETRY_MS[Math.min(retries, SESSION_RETRY_MS.length - 1)],
			)
		return { status: "loading" }
	}
	const answered = (): Session =>
		override === "verifying"
			? { status: "loading", socialReturn: override }
			: override === "failed"
				? { status: "signedOut", socialReturn: override }
				: fromAtom()
	const compute = (): Session => {
		const session = answered()
		if (session.status !== "loading") {
			presumed = undefined
			if (override === "dropped") {
				if (session.status === "signedOut") return { ...session, socialReturn: "failed" }
				// Someone signed in already: the dropped return is moot, and a later sign-out isn't it.
				override = undefined
			}
			return session
		}
		return presumed && !session.socialReturn ? { status: "loading", presumed } : session
	}
	let snapshot = compute()
	const read = () => {
		const next = compute()
		if (JSON.stringify(next) === JSON.stringify(snapshot)) return
		snapshot = next
		for (const listener of [...listeners]) listener()
	}
	return {
		setSocialReturn(next: Override) {
			override = next
			read()
		},
		getSnapshot() {
			// The route guard can finish before SessionGate mounts. Auth may change in that gap;
			// refresh from its source before the gate can admit children, retaining snapshot identity.
			if (!stop) read()
			return snapshot
		},
		subscribe(listener: () => void) {
			listeners.add(listener)
			stop ??= atom.subscribe(read)
			return () => {
				listeners.delete(listener)
				if (listeners.size > 0) return
				stop?.()
				stop = undefined
			}
		},
	}
}

export type SessionStore = ReturnType<typeof sessionStore>
