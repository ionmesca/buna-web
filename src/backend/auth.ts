// Auth seam (ADR 0004, 0012): Better Auth on the Convex site, reached through this app's own origin
// (docs/auth/same-origin.md) or across origins, plus Convex JWTs. The app gets sessions, sign-in
// (Google, Apple, an email code, a password), sign-out and HTTP tokens through AuthPort.
import { AUTH_COPY, type AuthAnswer, no } from "./auth-answers"
import { type BetterAuthClient, makeAuthClient } from "./auth-client"
import { withEarlyToken } from "./auth-early-token"
import type { AuthPort, SignInWays } from "./auth-port"
import { type SessionAtom, sessionStore } from "./auth-session"
import { takeSocialStart } from "./auth-social-start"
import type { AuthRoute } from "./config"
import { ERROR_COPY } from "./errors"
import { rememberedAccount } from "./memory"

export type { AuthAnswer } from "./auth-answers"
export { AUTH_COPY, authAnswerFrom } from "./auth-answers"
export type { BetterAuthClient } from "./auth-client"
export type { AuthPort, SignInWays } from "./auth-port"
export type { Session, SessionAtom, SessionUser } from "./auth-session"
export { sessionFrom, sessionStore } from "./auth-session"

export const SOCIAL_RETURN_TIMEOUT_MS = 15_000

/**
 * Take the one-time return token off the URL before the provider mounts, so it cannot exchange the
 * token twice. The token counts only in the tab that started the sign-in (auth-social-start.ts);
 * anywhere else it is dropped. The exchange itself loads only for a browser coming back from Google
 * or Apple.
 */
function takeOneTimeToken(): { token?: string; dropped?: boolean } {
	if (typeof window === "undefined" || !window.location.href) return {}
	const started = takeSocialStart()
	const url = new URL(window.location.href)
	if (!url.searchParams.has("ott")) return {}
	const token = url.searchParams.get("ott") ?? ""
	url.searchParams.delete("ott")
	window.history.replaceState(window.history.state, "", url)
	return started ? { token } : { dropped: true }
}

/** Where the crossDomain client kept the session cookie (session-handover.ts). */
const STORED_COOKIE_KEY = "better-auth_cookie"

const localStore = () => {
	try {
		return typeof window === "undefined" ? undefined : window.localStorage
	} catch {
		return undefined
	}
}

const storedCookie = () => {
	try {
		return typeof window !== "undefined" && window.localStorage.getItem(STORED_COOKIE_KEY) !== null
	} catch {
		return false
	}
}

/**
 * What a sign-in says when its code will not load: AUTH_COPY.unreachable, written out here so the
 * first load needs none of auth-answers.ts (auth.test.ts holds the two together).
 */
export const UNREACHABLE_ANSWER: AuthAnswer = {
	ok: false,
	code: "unreachable",
	message: "We couldn't reach Buna. Check your connection and try again.",
}
const unreachable = () => UNREACHABLE_ANSWER

const SIGN_IN_WAYS = [
	"signInEmail",
	"signInSocial",
	"sendSignInCode",
	"signInWithCode",
	"signInWithGoogleToken",
] as const satisfies readonly (keyof SignInWays)[]

/**
 * Every way to sign in, loaded on first use (auth-sign-in.ts), so the first screen of a signed-in
 * person carries none of it.
 */
function lazySignIn(
	authClient: BetterAuthClient,
	signedIn: (answer: AuthAnswer) => AuthAnswer,
): SignInWays {
	const load = () =>
		import("./auth-sign-in").then(({ signInWays }) => signInWays(authClient, signedIn))
	type Way = (input: never) => Promise<AuthAnswer>
	return Object.fromEntries(
		SIGN_IN_WAYS.map((key) => [
			key,
			(input: never) => load().then((ways) => (ways[key] as Way)(input), unreachable),
		]),
	) as SignInWays
}

/**
 * Whether this open asks for its Convex token beside the session read (auth-early-token.ts): only a
 * browser that most likely holds a session. Across origins the stored session says so. A same-origin
 * session is an HttpOnly cookie nothing here can read, so the hint is an account that kept screens on
 * this device and has not signed out since (memory.ts wipes them at sign-out). A return from Google or
 * Apple, and a handover that is about to swap the cookie, wait for the session like before.
 */
export function asksTokenEarly(open: {
	sameOrigin: boolean
	returning: boolean
	storedSession: boolean
	remembered: boolean
}): boolean {
	if (open.returning) return false
	return open.sameOrigin ? !open.storedSession && open.remembered : open.storedSession
}

/**
 * The auth seam for `siteUrl`, the Convex site. With `route` "same-origin" the browser reaches
 * Better Auth on this page's own origin, whose `/api/auth` passes requests on to the Convex site
 * (docs/auth/same-origin.md); otherwise at the Convex site itself.
 */
export function createBetterAuth(
	siteUrl: string,
	route: AuthRoute = "convex-site",
): {
	port: AuthPort
	authClient: BetterAuthClient
} {
	const sameOrigin = route === "same-origin" && typeof window !== "undefined"
	const base = sameOrigin ? window.location.origin : siteUrl
	let controller: AbortController | undefined = new AbortController()
	const authClient = makeAuthClient(base, { sameOrigin }, () => controller?.signal)
	const { token, dropped } = takeOneTimeToken()
	const remembered = rememberedAccount(localStore())
	const early = asksTokenEarly({
		sameOrigin,
		returning: token !== undefined,
		storedSession: storedCookie(),
		remembered: sameOrigin && remembered !== undefined,
	})
	// Remembered screens are drawn before the session answers only where they exist and the token
	// is asked early: never on a return from Google or Apple, or before a stored session's handover.
	const session = sessionStore(authClient.$store.atoms.session as unknown as SessionAtom, {
		presumed: early ? remembered : undefined,
	})
	if (dropped) session.setSocialReturn("dropped")
	if (token === undefined) controller = undefined
	else {
		session.setSocialReturn("verifying")
		const returned = controller
		const deadline = setTimeout(() => returned.abort(), SOCIAL_RETURN_TIMEOUT_MS)
		void import("./auth-return")
			.then(({ restoreSocialReturn }) => restoreSocialReturn(authClient, session, returned, token))
			.catch(() => session.setSocialReturn("failed"))
			.finally(() => {
				clearTimeout(deadline)
				controller = undefined
			})
	}
	// Move a session the crossDomain client kept in storage into this origin's cookie, once. Only
	// a browser that has one loads the move (session-handover.ts), so nobody else pays for it.
	if (sameOrigin && token === undefined && storedCookie()) {
		session.setSocialReturn("verifying")
		void import("./session-handover")
			.then(({ browserStorage, handOverStoredSession }) =>
				handOverStoredSession({ storage: browserStorage(), authBaseURL: `${base}/api/auth` }),
			)
			.then((moved) => moved === "adopted" && authClient.$store.atoms.session?.get().refetch())
			.catch(() => {})
			.finally(() => session.setSocialReturn(undefined))
	}
	const signedIn = (answer: AuthAnswer) => {
		if (answer.ok) session.setSocialReturn(undefined)
		return answer
	}
	const port: AuthPort = {
		...session,
		...lazySignIn(authClient, signedIn),
		async signOut() {
			const { error } = await authClient.signOut().catch(() => ({ error: { status: 0 } }))
			if (!error) return { ok: true }
			return error.status
				? no("sign_out_failed", ERROR_COPY.generic)
				: no("unreachable", AUTH_COPY.unreachable)
		},
		async getToken() {
			const { data } = await authClient.convex.token({ fetchOptions: { throw: false } })
			return data?.token ?? null
		},
	}
	if (!early) return { port, authClient }
	const sessionId = () => authClient.$store.atoms.session?.get().data?.session?.id
	return { port, authClient: withEarlyToken(authClient, { sessionId }) }
}
