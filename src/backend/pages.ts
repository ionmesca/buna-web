// Paged live reads ("a limit is a page size, never a wall"). Each page is its own live query,
// started after the one before it, by that page's cursor. Earlier pages stay while later ones load;
// an item that a live change shifts into a later page is shown once (dedupe by id). A failed later
// page keeps everything already shown and offers `loadMore()` again as the retry.
// Known gap: an insert inside an earlier page can push its last item out of view until the next
// loadMore, because page cursors are fixed when each page starts (Convex's own hook splits pages).
import type { FunctionReference } from "convex/server"
import type { BackendClient } from "./client"
import type { UserFacingError } from "./errors"
import {
	type Loadable,
	lazyListeners,
	type Observed,
	type ObserveOptions,
	observeQuery,
	type QuerySpec,
} from "./query"

export interface PagedSpec<T> {
	ref: FunctionReference<"query">
	/** The query arguments for the page that starts at `cursor` (null for the first page). */
	args(cursor: string | null): Record<string, unknown>
	/** Reads one page: its items, and the cursor of the next page (null when this is the last). */
	page(raw: unknown): { items: T[]; cursor: string | null }
	id(item: T): string
}

export type Paged<T> =
	| { status: "loading" }
	| { status: "error"; error: UserFacingError; retry(): void }
	| {
			status: "ready"
			items: T[]
			hasMore: boolean
			loadingMore: boolean
			moreError?: UserFacingError
			reconnecting: boolean
	  }

/** One snapshot from every page: earlier pages first, each item once (by id). */
function combine<T>(
	states: Array<Loadable<{ items: T[]; cursor: string | null }>>,
	id: (item: T) => string,
): Paged<T> {
	const [first] = states
	if (!first || first.status === "loading") return { status: "loading" }
	if (first.status === "error") return first
	const seen = new Set<string>()
	const items: T[] = []
	let loadingMore = false
	let moreError: UserFacingError | undefined
	let cursor: string | null = null
	for (const state of states) {
		if (state.status === "loading") loadingMore = true
		if (state.status === "error") moreError = state.error
		if (state.status !== "ready") break
		cursor = state.data.cursor
		for (const item of state.data.items) {
			const key = id(item)
			if (seen.has(key)) continue
			seen.add(key)
			items.push(item)
		}
	}
	const hasMore = loadingMore || moreError !== undefined || cursor !== null
	const ready = {
		status: "ready",
		items,
		hasMore,
		loadingMore,
		reconnecting: first.reconnecting,
	} as const
	return moreError ? { ...ready, moreError } : ready
}

type Page<T> = Observed<Loadable<{ items: T[]; cursor: string | null }>>

export function observePages<T>(
	client: BackendClient,
	spec: PagedSpec<T>,
	options: ObserveOptions,
): Observed<Paged<T>> & { loadMore(): void } {
	const pages: Array<{ page: Page<T>; stop?: () => void }> = []
	let snapshot: Paged<T> = { status: "loading" }
	let basis: unknown[] = []
	let active = false

	const pageSpec = (cursor: string | null): QuerySpec<{ items: T[]; cursor: string | null }> => ({
		ref: spec.ref,
		args: spec.args(cursor),
		parse: spec.page,
	})
	const addPage = (cursor: string | null) => {
		const entry: { page: Page<T>; stop?: () => void } = {
			page: observeQuery(client, pageSpec(cursor), options),
		}
		pages.push(entry)
		if (active) entry.stop = entry.page.subscribe(store.emit)
	}
	const store = lazyListeners(() => {
		active = true
		if (pages.length === 0) addPage(null)
		for (const entry of pages) entry.stop ??= entry.page.subscribe(store.emit)
		return () => {
			active = false
			for (const entry of pages) {
				entry.stop?.()
				entry.stop = undefined
			}
		}
	})

	return {
		get() {
			const states = pages.map((entry) => entry.page.get())
			if (states.length !== basis.length || states.some((s, i) => s !== basis[i])) {
				basis = states
				snapshot = combine(states, spec.id)
			}
			return snapshot
		},
		subscribe: store.subscribe,
		loadMore() {
			const last = pages.at(-1)?.page.get()
			if (!last) return
			if (last.status === "error") return last.retry()
			if (last.status !== "ready" || last.data.cursor === null) return
			addPage(last.data.cursor)
			store.emit()
		},
	}
}
