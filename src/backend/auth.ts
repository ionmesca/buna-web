// The auth seam (ADR 0004, 0012): email and password through better-auth on the Convex site URL,
// with the cross-domain plugin (the app and the backend live on different origins) and the Convex
// plugin (it mints the JWT the Convex client and the chat stream send). The app sees an AuthPort:
// a session snapshot to subscribe to, sign in, sign out, and a token for HTTP routes.
import { convexClient, crossDomainClient } from "@convex-dev/better-auth/client/plugins"
import type { BetterAuthClientPlugin } from "better-auth"
import { createAuthClient } from "better-auth/react"

export interface SessionUser {
	id: string
	name: string
	email: string
}

export type Session =
	| { status: "loading"; socialReturn?: "verifying" }
	| { status: "signedOut"; socialReturn?: "failed" }
	| { status: "signedIn"; user: SessionUser }

export type AuthAnswer = { ok: true } | { ok: false; code: string; message: string }

export interface AuthPort {
	getSnapshot(): Session
	subscribe(listener: () => void): () => void
	signInEmail(input: { email: string; password: string }): Promise<AuthAnswer>
	signInSocial(input: { provider: "apple" | "google"; next: string }): Promise<AuthAnswer>
	signOut(): Promise<void>
	/** The Convex JWT for HTTP routes (the chat stream); null when signed out. */
	getToken(): Promise<string | null>
}

export const AUTH_COPY = {
	wrongCredentials: "That email and password don't match.",
	tooMany: "Too many tries. Wait a minute and try again.",
	unreachable: "We couldn't reach Buna. Check your connection and try again.",
	generic: "Signing in didn't work, so try again in a minute.",
	unfinished: "That sign-in didn't finish. Try again.",
} as const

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

/** A better-auth call's `{ error }` → an answer with copy. */
export function authAnswerFrom(result: {
	error?: { code?: string; status?: number; message?: string } | null
}): AuthAnswer {
	const error = result.error
	if (!error) return { ok: true }
	if (error.code === "INVALID_EMAIL_OR_PASSWORD" || error.status === 401)
		return { ok: false, code: "wrong_credentials", message: AUTH_COPY.wrongCredentials }
	if (error.status === 429) return { ok: false, code: "rate_limited", message: AUTH_COPY.tooMany }
	if (!error.status) return { ok: false, code: "unreachable", message: AUTH_COPY.unreachable }
	return { ok: false, code: "auth_failed", message: AUTH_COPY.generic }
}

function makeAuthClient(siteUrl: string) {
	// The cross-domain plugin's declared fetch types lag better-auth 1.6's by a generic; it is the
	// same plugin at runtime (session cookie kept in storage and sent as a header across origins).
	const crossDomain = crossDomainClient() as unknown as BetterAuthClientPlugin
	return createAuthClient({ baseURL: siteUrl, plugins: [convexClient(), crossDomain] })
}

export type BetterAuthClient = ReturnType<typeof makeAuthClient>

/** better-auth's session atom, as far as the store reads it (a nanostores atom). */
export interface SessionAtom {
	get(): { data?: unknown; isPending?: boolean }
	/** Calls the listener at once and on every change; returns the unsubscribe. */
	subscribe(listener: () => void): () => void
}

/**
 * The session as a store: one subscription to the atom while anyone listens, one shared snapshot,
 * and every listener told when it changes. Unobserved reads stay current during lazy route loading.
 */
export function sessionStore(atom: SessionAtom) {
	let socialReturn: "verifying" | "failed" | undefined
	let snapshot = sessionFrom(atom.get())
	const listeners = new Set<() => void>()
	let stop: (() => void) | undefined
	const read = () => {
		const next: Session =
			socialReturn === "verifying"
				? { status: "loading", socialReturn }
				: socialReturn === "failed"
					? { status: "signedOut", socialReturn }
					: sessionFrom(atom.get())
		if (JSON.stringify(next) === JSON.stringify(snapshot)) return
		snapshot = next
		for (const listener of [...listeners]) listener()
	}
	return {
		setSocialReturn(next: typeof socialReturn) {
			socialReturn = next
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

/** Own the one-time return before mounting the provider, so it cannot exchange the token twice. */
async function restoreSocialReturn(
	authClient: BetterAuthClient,
	session: ReturnType<typeof sessionStore>,
) {
	if (typeof window === "undefined" || !window.location.href) return
	const url = new URL(window.location.href)
	if (!url.searchParams.has("ott")) return
	const token = url.searchParams.get("ott") ?? ""
	url.searchParams.delete("ott")
	window.history.replaceState(window.history.state, "", url)
	session.setSocialReturn("verifying")
	try {
		const verified = await authClient.$fetch<{ session?: { token?: string } }>(
			"/cross-domain/one-time-token/verify",
			{ method: "POST", body: { token } },
		)
		const sessionToken = verified.data?.session?.token
		if (verified.error || !sessionToken) throw new Error("Incomplete sign-in")
		const restored = await authClient.getSession({
			fetchOptions: {
				headers: { Authorization: `Bearer ${sessionToken}` },
				throw: false,
			},
		})
		if (restored.error || sessionFrom(restored).status !== "signedIn")
			throw new Error("Incomplete sign-in")
		// refetch publishes the session atom, as the provider's updateSession signal does, but
		// lets the public gate keep controls busy until that refresh has actually completed.
		const atom = authClient.$store.atoms.session
		if (!atom) throw new Error("Incomplete sign-in")
		await atom.get().refetch()
		// Focus or reconnect can supersede that request. Wait for the current refresh as well.
		if (atom.get().isPending || atom.get().isRefetching)
			await new Promise<void>((resolve) => {
				const stop = atom.listen((value) => {
					if (value.isPending || value.isRefetching) return
					stop()
					resolve()
				})
			})
		const refreshed = atom.get()
		if (refreshed.error || sessionFrom(refreshed).status !== "signedIn")
			throw new Error("Incomplete sign-in")
		session.setSocialReturn(undefined)
	} catch {
		session.setSocialReturn("failed")
	}
}

export function createBetterAuth(siteUrl: string): {
	port: AuthPort
	authClient: BetterAuthClient
} {
	const authClient = makeAuthClient(siteUrl)
	const session = sessionStore(authClient.$store.atoms.session as unknown as SessionAtom)
	void restoreSocialReturn(authClient, session)
	const port: AuthPort = {
		...session,
		async signInEmail(input) {
			try {
				const answer = authAnswerFrom(await authClient.signIn.email(input))
				if (answer.ok) session.setSocialReturn(undefined)
				return answer
			} catch {
				return authAnswerFrom({ error: { status: 0 } })
			}
		},
		async signInSocial({ provider, next }) {
			// Return to the public gate while the auth seam exchanges the one-time token.
			// Only then does SignInScreen follow the sanitised next path.
			const callback = new URL("/sign-in", window.location.origin)
			callback.searchParams.set("next", next)
			const errorCallback = new URL(callback)
			errorCallback.searchParams.set("authError", "1")
			try {
				return authAnswerFrom(
					await authClient.signIn.social({
						provider,
						callbackURL: callback.href,
						newUserCallbackURL: callback.href,
						errorCallbackURL: errorCallback.href,
					}),
				)
			} catch {
				return authAnswerFrom({ error: { status: 0 } })
			}
		},
		async signOut() {
			await authClient.signOut().catch(() => undefined)
		},
		async getToken() {
			const { data } = await authClient.convex.token({ fetchOptions: { throw: false } })
			return data?.token ?? null
		},
	}
	return { port, authClient }
}
