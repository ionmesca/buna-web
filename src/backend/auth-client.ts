// Better Auth client wiring stays in the auth seam, including SDK-owned session refreshes.
import { convexClient, crossDomainClient } from "@convex-dev/better-auth/client/plugins"
import type { BetterAuthClientPlugin } from "better-auth"
import { createAuthClient } from "better-auth/react"

export function makeAuthClient(siteUrl: string, returnSignal: () => AbortSignal | undefined) {
	// The cross-domain plugin's declared fetch types lag better-auth 1.6's by a generic; it is the
	// same plugin at runtime (session cookie kept in storage and sent as a header across origins).
	const crossDomain = crossDomainClient() as unknown as BetterAuthClientPlugin
	return createAuthClient({
		baseURL: siteUrl,
		plugins: [convexClient(), crossDomain],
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
