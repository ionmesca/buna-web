// The backend factory (ADR 0004): picks the real adapters (Convex client, better-auth, the SSE chat
// transport, the real clock) or, only in a dev or demo build with VITE_FAKE_BACKEND=1, the fakes.
// The flag is read as a literal `import.meta.env` property so a production build drops the fake
// import entirely (scripts/check-dist.ts proves it).
import { ConvexReactClient } from "convex/react"
import { createBetterAuth } from "./auth"
import { createChatTransport } from "./chat-stream"
import type { BackendClient } from "./client"
import { realClock } from "./clock"
import type { BunaConfig } from "./config"
import { observeConnection } from "./query"
import type { BackendRuntime } from "./seams"

export type { BackendRuntime }

export type RunnableConfig = Exclude<BunaConfig, { status: "missing" }>

/**
 * A live Convex client on its own, for contract tests and scripts. In the app, the provider sets
 * auth from the better-auth session; here `fetchToken` does.
 */
export function connectClient(
	convexUrl: string,
	fetchToken?: () => Promise<string | null>,
): BackendClient & { setAuth: ConvexReactClient["setAuth"] } {
	const convex = new ConvexReactClient(convexUrl, { unsavedChangesWarning: false })
	if (fetchToken) convex.setAuth(fetchToken)
	return convex
}

export async function createBackendRuntime(config: RunnableConfig): Promise<BackendRuntime> {
	if (import.meta.env.VITE_FAKE_BACKEND === "1" && config.status === "fake") {
		const { createDemoRuntime } = await import("./fake/demo")
		return createDemoRuntime()
	}
	if (config.status !== "ready") throw new Error("This build has no fake backend.")
	const convex = new ConvexReactClient(config.convexUrl)
	const { port: auth, authClient } = createBetterAuth(config.convexSiteUrl)
	const client: BackendClient = convex
	return {
		mode: "live",
		client,
		auth,
		chat: createChatTransport({ siteUrl: config.convexSiteUrl, getToken: auth.getToken }),
		clock: realClock,
		connection: observeConnection(client, { clock: realClock }),
		appOrigins: config.appOrigins,
		live: { convex, authClient },
	}
}
