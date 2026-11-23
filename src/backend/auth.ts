// Auth seam (ADR 0004, 0012): Better Auth on the Convex site, reached through this app's own origin
// (docs/auth/same-origin.md) or across origins, plus Convex JWTs. The app gets sessions, sign-in
// (Google, Apple, an email code, a password), sign-out and HTTP tokens through AuthPort.
import { type AuthAnswer, authAnswerFrom, codeAnswerFrom, sendCodeAnswerFrom } from "./auth-answers"
import { type BetterAuthClient, makeAuthClient } from "./auth-client"
import {
	type Session,
	type SessionAtom,
	type SessionStore,
	sessionFrom,
	sessionStore,
} from "./auth-session"
import { authBaseUrl } from "./config"

export type { AuthAnswer } from "./auth-answers"
export { AUTH_COPY, authAnswerFrom, codeAnswerFrom, sendCodeAnswerFrom } from "./auth-answers"
export type { BetterAuthClient } from "./auth-client"
export type { Session, SessionAtom, SessionUser } from "./auth-session"
export { sessionFrom, sessionStore } from "./auth-session"

export interface AuthPort {
	getSnapshot(): Session
	subscribe(listener: () => void): () => void
	signInEmail(input: { email: string; password: string }): Promise<AuthAnswer>
	signInSocial(input: { provider: "apple" | "google"; next: string }): Promise<AuthAnswer>
	/** Email a six-digit sign-in code. The answer never says whether the address has an account. */
	sendSignInCode(input: { email: string }): Promise<AuthAnswer>
	signInWithCode(input: { email: string; code: string }): Promise<AuthAnswer>
	/** Google One Tap: sign in with the ID token Google handed the page. */
	signInWithGoogleToken(input: { idToken: string }): Promise<AuthAnswer>
	signOut(): Promise<void>
	/** The Convex JWT for HTTP routes (the chat stream); null when signed out. */
	getToken(): Promise<string | null>
}

export const SOCIAL_RETURN_TIMEOUT_MS = 15_000

/** Publish the refreshed SDK session, including a focus/reconnect replacement, within the deadline. */
async function refreshReturnedSession(authClient: BetterAuthClient, signal: AbortSignal) {
	const atom = authClient.$store.atoms.session
	if (!atom) throw new Error("Incomplete sign-in")
	await atom.get().refetch()
	signal.throwIfAborted()
	if (atom.get().isPending || atom.get().isRefetching)
		await new Promise<void>((resolve, reject) => {
			const abort = () => {
				stop()
				reject(signal.reason)
			}
			const stop = atom.listen((value) => {
				if (value.isPending || value.isRefetching) return
				signal.removeEventListener("abort", abort)
				stop()
				resolve()
			})
			signal.addEventListener("abort", abort, { once: true })
		})
	signal.throwIfAborted()
	return atom.get()
}

/** Own the one-time return before mounting the provider, so it cannot exchange the token twice. */
async function restoreSocialReturn(
	authClient: BetterAuthClient,
	session: SessionStore,
	controller: AbortController,
) {
	if (typeof window === "undefined" || !window.location.href) return
	const url = new URL(window.location.href)
	if (!url.searchParams.has("ott")) return
	const token = url.searchParams.get("ott") ?? ""
	url.searchParams.delete("ott")
	window.history.replaceState(window.history.state, "", url)
	session.setSocialReturn("verifying")
	const { signal } = controller
	let timer: ReturnType<typeof setTimeout> | undefined
	const deadline = new Promise<never>((_, reject) => {
		timer = setTimeout(() => {
			controller.abort()
			reject(signal.reason)
		}, SOCIAL_RETURN_TIMEOUT_MS)
	})
	const restore = async () => {
		const verified = await authClient.$fetch<{ session?: { token?: string } }>(
			"/cross-domain/one-time-token/verify",
			{ method: "POST", body: { token }, signal },
		)
		signal.throwIfAborted()
		const sessionToken = verified.data?.session?.token
		if (verified.error || !sessionToken) throw new Error("Incomplete sign-in")
		const restored = await authClient.getSession({
			fetchOptions: {
				signal,
				headers: { Authorization: `Bearer ${sessionToken}` },
				throw: false,
			},
		})
		signal.throwIfAborted()
		if (restored.error || sessionFrom(restored).status !== "signedIn")
			throw new Error("Incomplete sign-in")
		const refreshed = await refreshReturnedSession(authClient, signal)
		if (refreshed.error || sessionFrom(refreshed).status !== "signedIn")
			throw new Error("Incomplete sign-in")
	}
	try {
		await Promise.race([restore(), deadline])
		session.setSocialReturn(undefined)
	} catch {
		controller.abort()
		// Undo cookies/cache installed earlier in the incomplete exchange, including on reload.
		localStorage.removeItem("better-auth_cookie")
		localStorage.removeItem("better-auth_session_data")
		const atom = authClient.$store.atoms.session
		if (atom)
			atom.set({ ...atom.get(), data: null, error: null, isPending: false, isRefetching: false })
		session.setSocialReturn("failed")
	} finally {
		clearTimeout(timer)
	}
}

/** Where the crossDomain client kept the session cookie (session-handover.ts). */
const STORED_COOKIE_KEY = "better-auth_cookie"

const storedCookie = () => {
	try {
		return typeof window !== "undefined" && window.localStorage.getItem(STORED_COOKIE_KEY) !== null
	} catch {
		return false
	}
}

/**
 * Move a session the crossDomain client kept in storage into this origin's cookie, once. Only a
 * browser that has one loads the move (session-handover.ts), so nobody else pays for it.
 */
async function adoptStoredSession(
	authClient: BetterAuthClient,
	session: SessionStore,
	base: string,
) {
	if (!storedCookie()) return
	session.setSocialReturn("verifying")
	try {
		const { browserStorage, handOverStoredSession } = await import("./session-handover")
		const moved = await handOverStoredSession({
			storage: browserStorage(),
			authBaseURL: `${base}/api/auth`,
		})
		if (moved === "adopted") await authClient.$store.atoms.session?.get().refetch()
	} finally {
		session.setSocialReturn(undefined)
	}
}

const hasOneTimeToken = () =>
	typeof window !== "undefined" &&
	Boolean(window.location.href) &&
	new URL(window.location.href).searchParams.has("ott")

const unreachable = () => authAnswerFrom({ error: { status: 0 } })

/** Sign-in by an emailed code and by Google One Tap, for the port. */
function codeAndOneTap(
	authClient: BetterAuthClient,
	signedIn: (answer: AuthAnswer) => AuthAnswer,
): Pick<AuthPort, "sendSignInCode" | "signInWithCode" | "signInWithGoogleToken"> {
	return {
		async sendSignInCode({ email }) {
			try {
				return sendCodeAnswerFrom(
					await authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" }),
				)
			} catch {
				return unreachable()
			}
		},
		async signInWithCode({ email, code }) {
			try {
				return signedIn(codeAnswerFrom(await authClient.signIn.emailOtp({ email, otp: code })))
			} catch {
				return unreachable()
			}
		},
		async signInWithGoogleToken({ idToken }) {
			try {
				const answer = authAnswerFrom(
					await authClient.$fetch("/one-tap/callback", { method: "POST", body: { idToken } }),
				)
				if (answer.ok) await authClient.$store.atoms.session?.get().refetch()
				return signedIn(answer)
			} catch {
				return unreachable()
			}
		},
	}
}

export function createBetterAuth(siteUrl: string): {
	port: AuthPort
	authClient: BetterAuthClient
} {
	const base = authBaseUrl(siteUrl)
	const sameOrigin = base !== siteUrl
	let controller: AbortController | undefined = new AbortController()
	const authClient = makeAuthClient(base, { sameOrigin }, () => controller?.signal)
	const session = sessionStore(authClient.$store.atoms.session as unknown as SessionAtom)
	const returning = hasOneTimeToken()
	void restoreSocialReturn(authClient, session, controller).finally(() => {
		controller = undefined
	})
	if (sameOrigin && !returning) void adoptStoredSession(authClient, session, base).catch(() => {})
	const signedIn = (answer: AuthAnswer) => {
		if (answer.ok) session.setSocialReturn(undefined)
		return answer
	}
	const port: AuthPort = {
		...session,
		async signInEmail(input) {
			try {
				return signedIn(authAnswerFrom(await authClient.signIn.email(input)))
			} catch {
				return unreachable()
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
				return unreachable()
			}
		},
		...codeAndOneTap(authClient, signedIn),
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
