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
		},
	})
}

export type BetterAuthClient = ReturnType<typeof makeAuthClient>
