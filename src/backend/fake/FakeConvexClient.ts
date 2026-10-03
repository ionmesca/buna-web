// FakeConvexClient: the test adapter at the Convex-client seam (ADR 0004, 0009). It implements the
// part of ConvexReactClient the app uses (watchQuery, mutation with optimisticUpdate, action, query,
// connection state) over per-function handlers and an in-memory db. Live queries re-run after every
// write; an optimistic update shows at once and is dropped when the write settles; a write waits
// while disconnected; a missing handler throws `FakeHandlerMissing: <name>` so no test passes on
// `undefined`. Known simplification: an optimistic update runs once, against the data it saw then.
import { getFunctionName } from "convex/server"
import type { BackendClient } from "../client"
import { createFakeDb, type FakeDb } from "./db"
import { createLiveQueries, type FakeHandlers } from "./live-queries"

export type { FakeContext, FakeHandler, FakeHandlers } from "./live-queries"

interface FakeOptions {
	seed?: (db: FakeDb) => void
	handlers?: FakeHandlers
	/** Delay before results and writes land; 0 (default) means the next microtask. */
	latencyMs?: number
	now?: () => number
}

export interface FakeBackend {
	client: BackendClient
	db: FakeDb
	setConnection(state: "connected" | "disconnected"): void
	/** Holds every write until the returned release() is called, so optimistic state is visible. */
	hold(): () => void
	/** The next write to `name` throws `error` without applying. */
	failNext(name: string, error: unknown): void
	/** The next write to `name` applies, then its answer is lost (a connection drop). */
	dropNextAnswer(name: string): void
	/** Every run of query `name` throws `error` until called again with undefined. */
	failQuery(name: string, error: unknown): void
	/** Resolves once every pending result and runnable write has landed. */
	settle(): Promise<void>
}

type Ref = Parameters<typeof getFunctionName>[0]
type Args = Record<string, unknown>

export function createFakeBackend(options: FakeOptions = {}): FakeBackend {
	const now = options.now ?? (() => Date.now())
	const db = createFakeDb(now)
	options.seed?.(db)
	const live = createLiveQueries(db, now, options.handlers ?? {}, options.latencyMs ?? 0)
	let connected = true
	let held: Promise<void> | undefined
	const connectionListeners = new Set<(state: unknown) => void>()
	const failures = new Map<string, unknown>()
	const drops = new Set<string>()
	let waiters: Array<() => void> = []

	const connectionState = () => ({
		hasInflightRequests: live.inflight() > 0,
		isWebSocketConnected: connected,
		timeOfOldestInflightRequest: null,
		hasEverConnected: true,
		connectionCount: 1,
		connectionRetries: 0,
		inflightMutations: 0,
		inflightActions: 0,
	})

	async function ready() {
		if (options.latencyMs) await new Promise((r) => setTimeout(r, options.latencyMs))
		else await Promise.resolve()
		while (!connected || held) {
			if (held) await held
			if (!connected) await new Promise<void>((resolve) => waiters.push(resolve))
		}
	}

	async function write(ref: Ref, args: Args = {}, optimistic?: (store: unknown) => void) {
		const name = getFunctionName(ref)
		const layer = optimistic ? live.addLayer(optimistic) : undefined
		live.begin()
		try {
			await ready()
			if (failures.has(name)) {
				const error = failures.get(name)
				failures.delete(name)
				throw error
			}
			const result = live.runWrite(name, args)
			if (drops.delete(name)) throw new Error("Connection lost while the request was in flight")
			return result
		} finally {
			if (layer) live.removeLayer(layer)
			live.refresh()
			live.end()
		}
	}

	const client = {
		watchQuery: (ref: Ref, args: Args = {}) => live.watch(getFunctionName(ref), args),
		mutation: (ref: Ref, args?: Args, opts?: { optimisticUpdate?: (store: unknown) => void }) =>
			write(ref, args, opts?.optimisticUpdate),
		action: (ref: Ref, args?: Args) => write(ref, args),
		query: async (ref: Ref, args: Args = {}) => {
			await ready()
			return live.runQuery(getFunctionName(ref), args)
		},
		prewarmQuery: () => {},
		connectionState,
		subscribeToConnectionState: (cb: (state: unknown) => void) => {
			connectionListeners.add(cb)
			return () => connectionListeners.delete(cb)
		},
		close: async () => {},
	}

	return {
		// The fake satisfies the BackendClient surface structurally; Convex's generic overloads cannot
		// be restated here without copying its types, so the one cast lives at this seam.
		client: client as unknown as BackendClient,
		db,
		setConnection(state) {
			connected = state === "connected"
			for (const cb of connectionListeners) cb(connectionState())
			if (connected) {
				const ready = waiters
				waiters = []
				for (const resume of ready) resume()
			}
		},
		hold() {
			let release = () => {}
			held = new Promise<void>((resolve) => {
				release = () => {
					held = undefined
					resolve()
				}
			})
			return release
		},
		failNext: (name, error) => failures.set(name, error),
		dropNextAnswer: (name) => drops.add(name),
		failQuery: (name, error) => live.failQuery(name, error),
		settle: () => live.settle(),
	}
}
