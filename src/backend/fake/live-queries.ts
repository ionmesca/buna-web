// The fake client's reactive core: live query subscriptions over handlers, optimistic layers on top
// of server results, and change notification. Private to src/backend/fake.
import { getFunctionName } from "convex/server"
import { keyOf } from "../query"
import type { FakeDb } from "./db"

export interface FakeContext {
	db: FakeDb
	now(): number
}
/** A backend function, faked. Throw a ConvexError (see `fakeDomainError`) for a domain refusal. */
export type FakeHandler = (ctx: FakeContext, args: never) => unknown
export type FakeHandlers = Record<string, FakeHandler>

type Result = { value: unknown } | { error: unknown }
interface Sub {
	name: string
	args: Record<string, unknown>
	listeners: Set<() => void>
	result?: Result
	seen?: string
}
interface Layer {
	values: Map<string, unknown>
}
type Ref = Parameters<typeof getFunctionName>[0]

export { keyOf }

const serialize = (result: Result | undefined) =>
	result === undefined ? "∅" : "error" in result ? "error" : JSON.stringify(result.value)

export function createLiveQueries(
	db: FakeDb,
	now: () => number,
	handlers: FakeHandlers,
	latencyMs: number,
) {
	const subs = new Map<string, Sub>()
	const layers: Layer[] = []
	const queryErrors = new Map<string, unknown>()
	const ctx: FakeContext = { db, now }
	let pending = 0
	let inflight = 0

	const handler = (name: string): FakeHandler => {
		const found = handlers[name]
		if (!found) throw new Error(`FakeHandlerMissing: ${name}`)
		return found
	}
	const compute = (name: string, args: Record<string, unknown>): Result => {
		const forced = queryErrors.get(name)
		if (forced !== undefined) return { error: forced }
		const run = handler(name)
		try {
			return { value: structuredClone(run(ctx, args as never)) }
		} catch (error) {
			return { error }
		}
	}
	const visible = (key: string, upTo = layers.length): Result | undefined => {
		for (let i = upTo - 1; i >= 0; i--) {
			const layer = layers[i]
			if (layer?.values.has(key)) return { value: layer.values.get(key) }
		}
		return subs.get(key)?.result
	}
	const notifyChanged = () => {
		for (const [key, sub] of subs) {
			if (!sub.result) continue
			const current = serialize(visible(key))
			if (current === sub.seen) continue
			sub.seen = current
			for (const listener of [...sub.listeners]) listener()
		}
	}
	const defer = (fn: () => void) => {
		pending++
		const run = () => {
			pending--
			fn()
		}
		if (latencyMs > 0) setTimeout(run, latencyMs)
		else queueMicrotask(run)
	}

	return {
		watch(name: string, args: Record<string, unknown>) {
			handler(name)
			const key = keyOf(name, args)
			return {
				onUpdate(callback: () => void) {
					let sub = subs.get(key)
					if (!sub) {
						const created: Sub = { name, args, listeners: new Set() }
						sub = created
						subs.set(key, created)
						defer(() => {
							if (subs.get(key) !== created) return
							created.result = compute(name, args)
							notifyChanged()
						})
					}
					const current = sub
					current.listeners.add(callback)
					return () => {
						current.listeners.delete(callback)
						if (current.listeners.size === 0 && subs.get(key) === current) subs.delete(key)
					}
				},
				localQueryResult() {
					const result = visible(key)
					if (!result) return undefined
					if ("error" in result) throw result.error
					return structuredClone(result.value)
				},
				localQueryLogs: () => undefined,
				journal: () => undefined,
			}
		},
		runQuery(name: string, args: Record<string, unknown>) {
			const result = compute(name, args)
			if ("error" in result) throw result.error
			return result.value
		},
		runWrite(name: string, args: Record<string, unknown>) {
			const run = handler(name)
			const before = db.snapshot()
			try {
				return structuredClone(run(ctx, args as never))
			} catch (error) {
				db.restore(before)
				throw error
			}
		},
		refresh() {
			for (const sub of subs.values()) if (sub.result) sub.result = compute(sub.name, sub.args)
			notifyChanged()
		},
		addLayer(update: (store: unknown) => void): Layer {
			const layer: Layer = { values: new Map() }
			const depth = layers.length
			const readLayered = (key: string) => {
				const own = layer.values.has(key) ? { value: layer.values.get(key) } : visible(key, depth)
				return own && "value" in own ? structuredClone(own.value) : undefined
			}
			update({
				getQuery: (ref: Ref, args?: Record<string, unknown>) =>
					readLayered(keyOf(getFunctionName(ref), args)),
				setQuery: (ref: Ref, args: Record<string, unknown> | undefined, value: unknown) =>
					layer.values.set(keyOf(getFunctionName(ref), args), structuredClone(value)),
				getAllQueries: (ref: Ref) => {
					const name = getFunctionName(ref)
					return [...subs.entries()]
						.filter(([, sub]) => sub.name === name)
						.map(([key, sub]) => ({ args: sub.args, value: readLayered(key) }))
				},
			})
			layers.push(layer)
			notifyChanged()
			return layer
		},
		removeLayer(layer: Layer) {
			const index = layers.indexOf(layer)
			if (index >= 0) layers.splice(index, 1)
		},
		failQuery(name: string, error: unknown) {
			if (error === undefined) queryErrors.delete(name)
			else queryErrors.set(name, error)
		},
		begin: () => {
			inflight++
		},
		end: () => {
			inflight--
		},
		inflight: () => inflight,
		async settle() {
			for (let tick = 0; tick < 200; tick++) {
				await new Promise((resolve) => setTimeout(resolve, latencyMs > 0 ? latencyMs : 0))
				if (pending === 0 && tick >= 3) return
			}
		},
	}
}
