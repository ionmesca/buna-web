// Screen context: what the person is looking at, as a small read-only JSON snapshot (plan 1.8).
// Screens publish into it while mounted; actions read it (`ctx.screen`) and, later, the WebMCP read
// tools will. Ids sit next to names so an agent can act on what it reads. The snapshot is capped at
// 1,500 characters; the newest publisher wins the phase, and anything carrying imported text or chat
// content marks the whole snapshot untrusted.

export type Phase = "orient" | "plan" | "shop" | "cook" | "review" | "ui"

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

export interface ScreenSnapshot {
	phase: Phase | null
	/** Published values, by publisher key. */
	data: Record<string, Json>
	/** The snapshot as JSON text, at most SCREEN_CONTEXT_LIMIT characters. */
	text: string
	truncated: boolean
	/** True when any published value carries imported text or chat content. */
	untrusted: boolean
}

export interface ScreenContextReader {
	read(): ScreenSnapshot
}

export interface ScreenContextStore extends ScreenContextReader {
	/** Publishes `value` under `key` until the returned function is called. */
	publish(key: string, entry: { phase: Phase; value: Json; untrusted?: boolean }): () => void
	subscribe(listener: () => void): () => void
}

export const SCREEN_CONTEXT_LIMIT = 1500
const MARK = "…"

interface Entry {
	phase: Phase
	value: Json
	untrusted: boolean
	order: number
}

function render(data: Record<string, Json>): { text: string; truncated: boolean } {
	const text = JSON.stringify(data)
	if (text.length <= SCREEN_CONTEXT_LIMIT) return { text, truncated: false }
	return { text: text.slice(0, SCREEN_CONTEXT_LIMIT - MARK.length) + MARK, truncated: true }
}

export function createScreenContext(): ScreenContextStore {
	const entries = new Map<string, Entry>()
	const listeners = new Set<() => void>()
	let order = 0
	let snapshot: ScreenSnapshot | undefined
	const changed = () => {
		snapshot = undefined
		for (const listener of [...listeners]) listener()
	}
	return {
		read() {
			if (snapshot) return snapshot
			const sorted = [...entries.entries()].sort(([, a], [, b]) => a.order - b.order)
			const data = Object.fromEntries(sorted.map(([key, entry]) => [key, entry.value]))
			snapshot = {
				phase: sorted.at(-1)?.[1].phase ?? null,
				data,
				...render(data),
				untrusted: sorted.some(([, entry]) => entry.untrusted),
			}
			return snapshot
		},
		publish(key, entry) {
			order += 1
			const mine = { ...entry, untrusted: entry.untrusted ?? false, order }
			entries.set(key, mine)
			changed()
			return () => {
				if (entries.get(key) !== mine) return
				entries.delete(key)
				changed()
			}
		},
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
	}
}
