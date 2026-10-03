// Reading live data, framework-free (React wraps these in src/backend/react.tsx). A query is a
// QuerySpec: a typed function reference, its arguments and an edge parse of the answer. Observing
// one yields a Loadable that is loading until the first answer, ready with data afterwards (kept
// through a reconnect, flagged `reconnecting` only after the grace window), or an error with copy
// and a retry. Errors and reconnecting are separate on purpose: a blip never empties a screen.
import {
	type FunctionArgs,
	type FunctionReference,
	type FunctionReturnType,
	getFunctionName,
} from "convex/server"
import type { BackendClient } from "./client"
import type { Clock } from "./clock"
import { ERROR_COPY, toUserFacingError, type UserFacingError } from "./errors"

export type Loadable<T> =
	| { status: "loading" }
	| { status: "ready"; data: T; reconnecting: boolean }
	| { status: "error"; error: UserFacingError; retry(): void }

export interface QuerySpec<T> {
	readonly ref: FunctionReference<"query">
	readonly args: Record<string, unknown>
	/** Edge parse of the wire answer (loose Zod for `v.any()` returns). Throwing means "unexpected shape". */
	readonly parse: (raw: unknown) => T
}

export function querySpec<Q extends FunctionReference<"query">, T = FunctionReturnType<Q>>(
	ref: Q,
	args: FunctionArgs<Q>,
	parse?: (raw: FunctionReturnType<Q>) => T,
): QuerySpec<T> {
	return {
		ref,
		args: args as Record<string, unknown>,
		parse: (parse ?? ((raw: unknown) => raw)) as (raw: unknown) => T,
	}
}

/** A value that changes over time. `subscribe` starts the work; the last unsubscribe stops it. */
export interface Observed<S> {
	get(): S
	subscribe(listener: () => void): () => void
}

function stable(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(stable)
	if (value && typeof value === "object")
		return Object.fromEntries(
			Object.entries(value as Record<string, unknown>)
				.filter(([, v]) => v !== undefined)
				.sort(([a], [b]) => a.localeCompare(b))
				.map(([k, v]) => [k, stable(v)]),
		)
	return value
}

/** One string per function and arguments, independent of key order. */
export const keyOf = (name: string, args: Record<string, unknown> = {}) =>
	`${name}:${JSON.stringify(stable(args))}`

export const specKey = (spec: QuerySpec<unknown>) => keyOf(getFunctionName(spec.ref), spec.args)

/** A store of listeners that starts on the first subscriber and stops after the last. */
export function lazyListeners(start: () => () => void) {
	const listeners = new Set<() => void>()
	let stop: (() => void) | undefined
	return {
		emit: () => {
			for (const listener of [...listeners]) listener()
		},
		subscribe(listener: () => void) {
			listeners.add(listener)
			if (listeners.size === 1) stop = start()
			return () => {
				listeners.delete(listener)
				if (listeners.size === 0) {
					stop?.()
					stop = undefined
				}
			}
		},
	}
}

export type Connection = "connecting" | "connected" | "reconnecting"

/** The native reconnect grace (ConnectionMonitor.swift): a shorter drop never shows. */
export const RECONNECT_GRACE_MS = 1200

/** Client-wide connection state with the grace window applied. Subscribes to the client at once. */
export function observeConnection(
	client: BackendClient,
	options: { clock: Clock; graceMs?: number },
): Observed<Connection> & { dispose(): void } {
	const listeners = new Set<() => void>()
	let state: Connection = "connecting"
	let cancelGrace: (() => void) | undefined
	const set = (next: Connection) => {
		if (next === state) return
		state = next
		for (const listener of [...listeners]) listener()
	}
	const read = () => {
		const now = client.connectionState()
		if (now.isWebSocketConnected) {
			cancelGrace?.()
			cancelGrace = undefined
			return set("connected")
		}
		if (!now.hasEverConnected) return set("connecting")
		if (state === "connected" && !cancelGrace)
			cancelGrace = options.clock.after(options.graceMs ?? RECONNECT_GRACE_MS, () => {
				cancelGrace = undefined
				if (!client.connectionState().isWebSocketConnected) set("reconnecting")
			})
	}
	read()
	const unsubscribe = client.subscribeToConnectionState(read)
	return {
		get: () => state,
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		dispose() {
			unsubscribe()
			cancelGrace?.()
		},
	}
}

type Raw =
	| { kind: "loading" }
	| { kind: "value"; data: unknown }
	| { kind: "error"; error: unknown }

export interface ObserveOptions {
	connection: Observed<Connection>
}

const unexpectedShape: UserFacingError = { code: "unexpected_shape", message: ERROR_COPY.generic }

interface Watcher {
	stop(): void
	start(): void
}

/**
 * Observers of one query on one client. A failed Convex query stays failed while anyone still
 * watches it, so Retry stops every watcher of that query before starting them again.
 */
const watchers = new WeakMap<BackendClient, Map<string, Set<Watcher>>>()

/** Joins the watchers of one query; the returned function leaves (and forgets an empty group). */
function join(client: BackendClient, key: string, watcher: Watcher) {
	const byKey = watchers.get(client) ?? new Map<string, Set<Watcher>>()
	watchers.set(client, byKey)
	const group = byKey.get(key) ?? new Set<Watcher>()
	byKey.set(key, group)
	group.add(watcher)
	return {
		group,
		leave() {
			group.delete(watcher)
			if (group.size === 0 && byKey.get(key) === group) byKey.delete(key)
		},
	}
}

/** Observes one query. "skip" stays loading and never asks the backend. */
export function observeQuery<T>(
	client: BackendClient,
	spec: QuerySpec<T> | "skip",
	{ connection }: ObserveOptions,
): Observed<Loadable<T>> {
	let raw: Raw = { kind: "loading" }
	let snapshot: Loadable<T> = { status: "loading" }
	let basis: [Raw, boolean] | undefined
	const store = lazyListeners(() => {
		if (spec === "skip") return () => {}
		let stopWatch = watch(spec)
		const self: Watcher = {
			stop: () => stopWatch(),
			start() {
				raw = { kind: "loading" }
				stopWatch = watch(spec)
				store.emit()
			},
		}
		const { group, leave } = join(client, specKey(spec as QuerySpec<unknown>), self)
		const stopConnection = connection.subscribe(store.emit)
		retry = () => {
			const all = [...group]
			for (const watcher of all) watcher.stop()
			for (const watcher of all) watcher.start()
		}
		return () => {
			leave()
			stopWatch()
			stopConnection()
		}
	})
	let retry = () => {}

	function watch(active: QuerySpec<T>) {
		const handle = client.watchQuery(active.ref, active.args)
		const read = () => {
			try {
				const value = handle.localQueryResult()
				raw = value === undefined ? { kind: "loading" } : { kind: "value", data: value }
			} catch (error) {
				raw = { kind: "error", error }
			}
			store.emit()
		}
		const stop = handle.onUpdate(read)
		read()
		return stop
	}

	function compute(): Loadable<T> {
		if (raw.kind === "loading" || spec === "skip") return { status: "loading" }
		if (raw.kind === "error") {
			const { code, message } = toUserFacingError(raw.error)
			return { status: "error", error: { code, message }, retry: () => retry() }
		}
		try {
			const data = spec.parse(raw.data)
			return { status: "ready", data, reconnecting: connection.get() === "reconnecting" }
		} catch (error) {
			if (import.meta.env?.DEV) console.warn("Unexpected backend answer", error)
			return { status: "error", error: unexpectedShape, retry: () => retry() }
		}
	}

	return {
		get() {
			const reconnecting = connection.get() === "reconnecting"
			if (!basis || basis[0] !== raw || basis[1] !== reconnecting) {
				basis = [raw, reconnecting]
				snapshot = compute()
			}
			return snapshot
		},
		subscribe: store.subscribe,
	}
}

/**
 * Starts loading a query a route is about to show and holds it for `holdMs` (Convex's own default),
 * so the screen that mounts next finds it warm. The hold joins the query's watchers: a Retry
 * releases it with the rest instead of letting a hidden subscription keep the error alive.
 */
export function prewarmQuery(
	client: BackendClient,
	spec: QuerySpec<unknown>,
	{ clock, holdMs = PREWARM_HOLD_MS }: { clock: Clock; holdMs?: number },
): void {
	const unsubscribe = client.watchQuery(spec.ref, spec.args).onUpdate(() => {})
	let held = true
	const release = () => {
		if (!held) return
		held = false
		unsubscribe()
		cancel()
		leave()
	}
	const { leave } = join(client, specKey(spec), { stop: release, start: () => {} })
	const cancel = clock.after(holdMs, release)
}

export const PREWARM_HOLD_MS = 5000
