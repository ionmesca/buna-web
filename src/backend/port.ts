// What an action handler may call: one-shot reads and writes, typed by the generated `api`. Each run
// gets its own port, bound to the run's AbortSignal, so the runner can tell "never sent" from "sent,
// answer unknown": a write checks the signal before it leaves and records that it left. Reads do
// not count as dispatch (they change nothing). Live reads stay in query.ts.
import type { OptimisticLocalStore } from "convex/browser"
import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server"
import type { BackendClient } from "./client"

export type { OptimisticLocalStore }

/** An optimistic change to live query results, shown until the write settles (Convex semantics). */
export type OptimisticUpdate<Args> = (store: OptimisticLocalStore, args: Args) => void

export interface BackendPort {
	query<Q extends FunctionReference<"query">>(
		ref: Q,
		args: FunctionArgs<Q>,
	): Promise<FunctionReturnType<Q>>
	mutation<M extends FunctionReference<"mutation">>(
		ref: M,
		args: FunctionArgs<M>,
		options?: { optimisticUpdate?: OptimisticUpdate<FunctionArgs<M>> },
	): Promise<FunctionReturnType<M>>
	action<A extends FunctionReference<"action">>(
		ref: A,
		args: FunctionArgs<A>,
	): Promise<FunctionReturnType<A>>
}

export interface TrackedPort extends BackendPort {
	/** True once any write has left for the backend during this run. */
	readonly dispatched: boolean
}

/** Thrown by a write whose run was aborted before the write left. */
export class NotSentError extends Error {
	override name = "NotSentError"
	constructor() {
		super("The run was cancelled before anything was sent.")
	}
}

export function trackedPort(client: BackendClient, signal: AbortSignal): TrackedPort {
	let dispatched = false
	const leave = () => {
		if (signal.aborted) throw new NotSentError()
		dispatched = true
	}
	return {
		get dispatched() {
			return dispatched
		},
		query: (ref, args) => client.query(ref, args),
		mutation(ref, args, options) {
			leave()
			return client.mutation(ref, args, options)
		},
		action(ref, args) {
			leave()
			return client.action(ref, args)
		},
	}
}
