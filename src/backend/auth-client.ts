// Better Auth client wiring stays in the auth seam, including SDK-owned session refreshes.
import { convexClient, crossDomainClient } from "@convex-dev/better-auth/client/plugins"
import type { BetterAuthClientPlugin } from "better-auth"
import { emailOTPClient } from "better-auth/client/plugins"
import { createAuthClient } from "better-auth/react"

/**
 * Responses that set a session the SDK doesn't refresh for by itself: the one-time token after
 * Google or Apple, Google One Tap, and the move of a stored session into a cookie.
 */
const SETS_SESSION = new Set([
	"/cross-domain/one-time-token/verify",
	"/one-tap/callback",
	"/buna/adopt-session",
])

const sessionSignal = () =>
	({
		id: "buna-session-signal",
		atomListeners: [{ matcher: (path) => SETS_SESSION.has(path), signal: "$sessionSignal" }],
	}) satisfies BetterAuthClientPlugin

export interface AuthClientOptions {
	/**
	 * Auth on this app's own origin (`/api/auth`, a proxy to the Convex site): the session is an
	 * HttpOnly cookie. Otherwise the crossDomain client keeps it in storage and sends it as a header.
	 */
	sameOrigin: boolean
}

export function makeAuthClient(
	baseURL: string,
	{ sameOrigin }: AuthClientOptions,
	returnSignal: () => AbortSignal | undefined,
) {
	// The cross-domain plugin's declared fetch types lag better-auth's by a generic; it is the same
	// plugin at runtime. The same-origin client must not have it: it would move the cookie into a header.
	const crossDomain = crossDomainClient() as unknown as BetterAuthClientPlugin
	const plugins = [
		convexClient(),
		emailOTPClient(),
		sessionSignal(),
		...(sameOrigin ? [] : [crossDomain]),
	] as unknown as [ReturnType<typeof convexClient>, ReturnType<typeof emailOTPClient>]
	return createAuthClient({
		baseURL,
		plugins,
		// Every SDK request checks abort before the cross-domain cookie bridge runs.
		fetchOptions: {
			onRequest: (request) => {
				const signal = returnSignal()
				if (signal)
					request.signal = AbortSignal.any([signal, ...(request.signal ? [request.signal] : [])])
			},
			onSuccess: ({ request }) => request.signal?.throwIfAborted(),
			// A request the abandoned return started answers as unauthorised, however its transport
			// ends. The SDK swallows a failed deferred refresh (`needsRefresh`) and republishes the
			// session it read first; a 401 makes every SDK path settle on no session instead.
			customFetchImpl: async (input, init) => {
				const signal = returnSignal()
				try {
					const response = await fetch(input, init)
					return signal?.aborted ? abandoned() : response
				} catch (error) {
					if (signal?.aborted) return abandoned()
					throw error
				}
			},
		},
	})
}

const abandoned = () =>
	Response.json({ code: "SIGN_IN_ABANDONED", message: "Sign-in abandoned" }, { status: 401 })

export type BetterAuthClient = ReturnType<typeof makeAuthClient>
