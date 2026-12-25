// The five seams in one place (ADR 0004): what the app gets from the backend factory, live or fake.
// Voice is the fifth seam; its port types live in voice-port.ts and join here when S9 lands.
import type { ConvexReactClient } from "convex/react"
import type { AuthPort, BetterAuthClient } from "./auth"
import type { BillingLinks } from "./billing-links"
import type { ChatTransport } from "./chat-stream"
import type { BackendClient } from "./client"
import type { Clock } from "./clock"
import type { ImportFiles } from "./import-files"
import type { Connection, Observed } from "./query"

export interface BackendRuntime {
	mode: "live" | "fake"
	client: BackendClient
	auth: AuthPort
	chat: ChatTransport
	clock: Clock
	/** Recipe Import's photo and PDF route; absent where files can't be sent (Import offers none). */
	importFiles?: ImportFiles
	connection: Observed<Connection> & { dispose(): void }
	/** Where a plan owner pays or manages a plan; absent where nothing is sold. */
	billing?: BillingLinks
	/** Origins backend links may point at besides heybuna.com (links.ts). */
	appOrigins: string[]
	/** The live adapters, for <ConvexBetterAuthProvider>; absent on the fake. */
	live?: { convex: ConvexReactClient; authClient: BetterAuthClient }
}
