// The backend module's interface: the only door to Convex and better-auth (ADR 0004). Domains read
// with `useBackendQuery` and write through actions, whose handlers get a `BackendPort`.

export type { GenericId as Id } from "convex/values"
export { api } from "./api.gen"
export type { BackendClient } from "./client"
export { type Clock, realClock } from "./clock"
export { ERROR_COPY, readWriteResult, toUserFacingError, type UserFacingError } from "./errors"
export {
	type BackendPort,
	NotSentError,
	type OptimisticLocalStore,
	type OptimisticUpdate,
	trackedPort,
} from "./port"
export { type Loadable, type QuerySpec, querySpec } from "./query"
