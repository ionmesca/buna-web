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
import type { Connection } from "./connection"
import { ERROR_COPY, toUserFacingError, type UserFacingError } from "./errors"
import { rememberedRead, type ScreenMemory } from "./memory"
import type { Observed } from "./observed"

export type Loadable<T> =
	| { status: "loading" }
	| { status: "ready"; data: T; reconnecting: boolean }
	| { status: "error"; error: UserFacingError; retry(): void }

export interface QuerySpec<T> {
	readonly ref: FunctionReference<"query">
	readonly args: Record<string, unknown>
	/** Edge parse of the wire answer (loose Zod for `v.any()` returns). Throwing means "unexpected shape". */
	readonly parse: (raw: unknown) => T
	/**
	 * Keep the last answer on this device for the signed-in account and draw it on the next cold
	 * open until the live answer arrives (memory.ts). For the reads a first screen waits on.
	 */
	readonly remember?: boolean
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

/** The same read, remembered on this device between opens (memory.ts). */
export const remembered = <T>(spec: QuerySpec<T>): QuerySpec<T> => ({ ...spec, remember: true })

export type { Observed } from "./observed"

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

/** How long a store keeps going after its last subscriber leaves, and the clock that times it. */
export interface Hold {
	clock: Clock
	ms: number
}

/**
 * A store of listeners that starts on the first subscriber and stops after the last, or, with a
 * `hold`, that long after the last unless a subscriber comes back first (it then goes on as it was).
 */
export function lazyListeners(start: () => () => void, hold?: Hold) {
	const listeners = new Set<() => void>()
	let stop: (() => void) | undefined
	let held: (() => void) | undefined
	const halt = () => {
		held = undefined
		stop?.()
		stop = undefined
	}
	return {
		emit: () => {
			for (const listener of [...listeners]) listener()
		},
		subscribe(listener: () => void) {
			listeners.add(listener)
			if (listeners.size === 1) {
				if (held) held()
				else stop = start()
				held = undefined
			}
			return () => {
				if (!listeners.delete(listener) || listeners.size > 0) return
				if (hold) held = hold.clock.after(hold.ms, halt)
				else halt()
			}
		},
	}
}

export { type Connection, observeConnection, RECONNECT_GRACE_MS } from "./connection"

type Raw =
	| { kind: "loading" }
	| { kind: "value"; data: unknown }
	| { kind: "error"; error: unknown }

export interface ObserveOptions {
	connection: Observed<Connection>
	/** Where a `remember` spec's answers are kept; without one nothing is remembered. */
	memory?: ScreenMemory
	/** Keep watching this long after the last subscriber leaves (a kept screen, hidden). */
	hold?: Hold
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

/** What a query shows for its latest raw answer (or, before one, its remembered answer). */
function loadableOf<T>(
	spec: QuerySpec<T>,
	raw: Raw,
	recalled: { data: T } | undefined,
	live: { reconnecting: boolean; retry: () => void },
): Loadable<T> {
	const { reconnecting, retry } = live
	if (raw.kind === "loading")
		return recalled
			? { status: "ready", data: recalled.data, reconnecting: false }
			: { status: "loading" }
	if (raw.kind === "error") {
		const { code, message } = toUserFacingError(raw.error)
		return { status: "error", error: { code, message }, retry }
	}
	try {
		return { status: "ready", data: spec.parse(raw.data), reconnecting }
	} catch (error) {
		if (import.meta.env?.DEV) console.warn("Unexpected backend answer", error)
		return { status: "error", error: unexpectedShape, retry }
	}
}

/**
 * Observes one query. "skip" stays loading and never asks the backend. A `remember` spec shows the
 * answer kept from the last open (memory.ts) until the first live answer replaces it.
 */
export function observeQuery<T>(
	client: BackendClient,
	spec: QuerySpec<T> | "skip",
	{ connection, memory, hold }: ObserveOptions,
): Observed<Loadable<T>> {
	let raw: Raw = { kind: "loading" }
	let snapshot: Loadable<T> = { status: "loading" }
	let basis: [Raw, boolean, unknown] | undefined
	const key = spec === "skip" ? "" : specKey(spec as QuerySpec<unknown>)
	const kept = rememberedRead(memory, key, spec)
	const store = lazyListeners(() => {
		if (spec === "skip") return () => {}
		const settle = kept.watch()
		let stopWatch = watch(spec)
		const self: Watcher = {
			stop: () => stopWatch(),
			start() {
				raw = { kind: "loading" }
				stopWatch = watch(spec)
				store.emit()
			},
		}
		const { group, leave } = join(client, key, self)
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
			settle()
		}
	}, hold)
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
			if (raw.kind !== "loading") kept.live(raw.kind === "value" ? raw.data : undefined)
			store.emit()
		}
		const stop = handle.onUpdate(read)
		read()
		return stop
	}

	return {
		get() {
			const reconnecting = connection.get() === "reconnecting"
			const recalled = kept.current()
			if (!basis || basis[0] !== raw || basis[1] !== reconnecting || basis[2] !== recalled) {
				basis = [raw, reconnecting, recalled]
				snapshot =
					spec === "skip"
						? { status: "loading" }
						: loadableOf(spec, raw, recalled, { reconnecting, retry: () => retry() })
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
