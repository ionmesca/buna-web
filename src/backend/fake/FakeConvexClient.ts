// FakeConvexClient: the test adapter at the Convex-client seam (ADR 0004, 0009). It implements the
// part of ConvexReactClient the app uses (watchQuery, mutation with optimisticUpdate, action, query,
// connection state) over per-function handlers and an in-memory db. Live queries re-run after every
// write; an optimistic update shows at once and is dropped when the write settles; a write waits
// while disconnected; a missing handler throws `FakeHandlerMissing: <name>` so no test passes on
// `undefined`. Known simplification: an optimistic update runs once, against the data it saw then.
import { getFunctionName } from "convex/server"
import type { BackendClient } from "../client"
import { createFakeDb, type FakeDb } from "./db"
import { fakeHandlers } from "./handlers"
import { createLiveQueries, type FakeHandlers } from "./live-queries"

export type { FakeContext, FakeHandler, FakeHandlers } from "./live-queries"

interface FakeOptions {
	seed?: (db: FakeDb) => void
	/** Defaults to every faked function (`./handlers`). */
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
	/** The next write to `name` applies, then its answer is lost (a connection drop). Twice loses two. */
	dropNextAnswer(name: string): void
	/** Every run of query `name` throws `error` until called again with undefined. */
	failQuery(name: string, error: unknown): void
	/** Resolves once every pending result and runnable write has landed. */
	settle(): Promise<void>
	/** The live queries answer again: rows changed on the server's side, by no write of this app's. */
	refresh(): void
}

type Ref = Parameters<typeof getFunctionName>[0]
type Args = Record<string, unknown>
/** Convex calls an optimistic update with the local store and the mutation's arguments. */
type Optimistic = (store: unknown, args: Args) => void

/** Connection and hold state: writes and one-shot reads wait at `ready()` while either blocks. */
function createGate(latencyMs: number, inflight: () => number) {
	let connected = true
	let held: Promise<void> | undefined
	let waiters: Array<() => void> = []
	const listeners = new Set<(state: unknown) => void>()
	const state = () => ({
		hasInflightRequests: inflight() > 0,
		isWebSocketConnected: connected,
		timeOfOldestInflightRequest: null,
		hasEverConnected: true,
		connectionCount: 1,
		connectionRetries: 0,
		inflightMutations: inflight(),
		inflightActions: 0,
	})
	return {
		state,
		listeners,
		async ready() {
			if (latencyMs) await new Promise((r) => setTimeout(r, latencyMs))
			else await Promise.resolve()
			while (!connected || held) {
				if (held) await held
				if (!connected) await new Promise<void>((resolve) => waiters.push(resolve))
			}
		},
		setConnected(next: boolean) {
			connected = next
			for (const cb of listeners) cb(state())
			if (!connected) return
			const resume = waiters
			waiters = []
			for (const fn of resume) fn()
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
	}
}

export function createFakeBackend(options: FakeOptions = {}): FakeBackend {
	const now = options.now ?? (() => Date.now())
	const db = createFakeDb(now)
	options.seed?.(db)
	const live = createLiveQueries(db, now, options.handlers ?? fakeHandlers, options.latencyMs ?? 0)
	const gate = createGate(options.latencyMs ?? 0, live.inflight)
	const failures = new Map<string, unknown>()
	const drops: string[] = []

	async function write(ref: Ref, args: Args = {}, optimistic?: Optimistic) {
		const name = getFunctionName(ref)
		const layer = optimistic ? live.addLayer((store) => optimistic(store, args)) : undefined
		live.begin()
		try {
			await gate.ready()
			if (failures.has(name)) {
				const error = failures.get(name)
				failures.delete(name)
				throw error
			}
			const result = live.runWrite(name, args)
			if (drops.includes(name)) {
				drops.splice(drops.indexOf(name), 1)
				throw new Error("Connection lost while the request was in flight")
			}
			return result
		} finally {
			if (layer) live.removeLayer(layer)
			live.refresh()
			live.end()
		}
	}

	const client = {
		watchQuery: (ref: Ref, args: Args = {}) => live.watch(getFunctionName(ref), args),
		mutation: (ref: Ref, args?: Args, opts?: { optimisticUpdate?: Optimistic }) =>
			write(ref, args, opts?.optimisticUpdate),
		action: (ref: Ref, args?: Args) => write(ref, args),
		query: async (ref: Ref, args: Args = {}) => {
			await gate.ready()
			// As Convex does: a read a screen has open answers for it, its failure included.
			const open = live.watch(getFunctionName(ref), args).localQueryResult()
			return open === undefined ? live.runQuery(getFunctionName(ref), args) : open
		},
		connectionState: gate.state,
		subscribeToConnectionState: (cb: (state: unknown) => void) => {
			gate.listeners.add(cb)
			return () => gate.listeners.delete(cb)
		},
		close: async () => {},
	}

	return {
		// The fake satisfies the BackendClient surface structurally; Convex's generic overloads cannot
		// be restated here without copying its types, so the one cast lives at this seam.
		client: client as unknown as BackendClient,
		db,
		setConnection: (state) => gate.setConnected(state === "connected"),
		hold: () => gate.hold(),
		failNext: (name, error) => failures.set(name, error),
		dropNextAnswer: (name) => void drops.push(name),
		failQuery: (name, error) => live.failQuery(name, error),
		settle: () => live.settle(),
		refresh: () => live.refresh(),
	}
}
