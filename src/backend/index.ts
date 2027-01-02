// The backend module's interface: the only door to Convex and better-auth (ADR 0004). Domains read
// with `useBackendQuery(querySpec(api.x.y, args, parse))` in their data.ts and write through actions,
// whose handlers get a BackendPort. The composition root builds one runtime with
// `createBackendRuntime(runtimeConfig())` and wraps the app in <BackendProvider>.

export type { GenericId as Id } from "convex/values"
export { agentAddress } from "./agent-address"
export { api } from "./api.gen"
export {
	assistantAvailable,
	useAssistant,
	useAssistantAnswer,
	withoutAssistant,
} from "./assistant"
export type { AuthAnswer, AuthPort, Session, SessionUser } from "./auth"
export { AUTH_COPY } from "./auth"
export type {
	BillingLink,
	BillingLinkRequest,
	BillingLinks,
	BillingLinkTrouble,
} from "./billing-links"
export type { ChatAbout } from "./chat-about"
export type {
	ChatPhotos,
	PhotoBytes,
	PhotoTrouble,
	PhotoUpload,
	SavedPhoto,
} from "./chat-photos"
export {
	type ChatEvent,
	type ChatTransport,
	type ChatTurnEnd,
	type ChatTurnRequest,
	MAX_CHAT_MESSAGE,
} from "./chat-stream"
export type { BackendClient } from "./client"
export { type Clock, realClock } from "./clock"
export { type BunaConfig, runtimeConfig } from "./config"
export { ERROR_COPY, readWriteResult, toUserFacingError, type UserFacingError } from "./errors"
export type { ImportFiles } from "./import-files"
export { useKeptPages } from "./kept-pages"
export { type AppLink, type LinkOptions, linkFor, resolveHref } from "./links"
export { memoryFor, type ScreenMemory } from "./memory"
export type { Paged, PagedSpec } from "./pages"
export {
	type BackendPort,
	NotSentError,
	type OptimisticLocalStore,
	type OptimisticUpdate,
	trackedPort,
} from "./port"
export {
	type Connection,
	type Hold,
	KEPT_READS_HOLD_MS,
	type Loadable,
	type QuerySpec,
	querySpec,
	remembered,
	timedHold,
} from "./query"
export {
	BackendProvider,
	HoldReads,
	useBackend,
	useBackendQuery,
	useConnection,
	useOnItsWay,
	usePaginatedBackendQuery,
	usePrewarm,
	useSession,
} from "./react"
export {
	type BackendRuntime,
	connectClient,
	createBackendRuntime,
	type RunnableConfig,
} from "./runtime"
export { starterRecipes } from "./starter-recipes"
