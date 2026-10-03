// The Convex-client seam (ADR 0004): the part of ConvexReactClient the app uses. Two adapters:
// ConvexReactClient in the app, FakeConvexClient (src/backend/fake) in tests, stories and the
// no-backend demo. Everything above this file talks to a BackendClient, never to Convex directly.
import type { ConvexReactClient } from "convex/react"

export type BackendClient = Pick<
	ConvexReactClient,
	| "watchQuery"
	| "mutation"
	| "action"
	| "query"
	| "prewarmQuery"
	| "connectionState"
	| "subscribeToConnectionState"
	| "close"
>
