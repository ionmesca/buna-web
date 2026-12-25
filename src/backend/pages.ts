// Paged live reads ("a limit is a page size, never a wall"). Each page is its own live query,
// started after the one before it, by that page's cursor. Earlier pages stay while later ones load;
// an item that a live change shifts into a later page is shown once (dedupe by id). A failed later
// page keeps everything already shown and offers `loadMore()` again as the retry.
// When a live change moves where a page ends, the pages after it restart from the new boundary,
// so an insert or a removal never leaves an item out of reach. While they reload, the rows that
// were on screen after the fresh ones stay (a bridge), so the list never collapses mid-scroll.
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
	/** Remember each page between opens, as a `remember` QuerySpec does (memory.ts). */
	remember?: boolean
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

/**
 * The fresh rows, then the rows that were on screen after the last fresh row they share, each once.
 * Shown while restarted pages reload or wait for Retry; a removed row may linger until they answer.
 */
function bridge<T>(fresh: T[], shown: T[], id: (item: T) => string): T[] {
	const at = new Map(shown.map((item, i) => [id(item), i]))
	let from = 0
	for (let i = fresh.length - 1; i >= 0; i--) {
		const known = at.get(id(fresh[i] as T))
		if (known !== undefined) {
			from = known + 1
			break
		}
	}
	const seen = new Set(fresh.map(id))
	return [...fresh, ...shown.slice(from).filter((item) => !seen.has(id(item)))]
}

type Page<T> = Observed<Loadable<{ items: T[]; cursor: string | null }>>

const pageSpec = <T>(
	spec: PagedSpec<T>,
	cursor: string | null,
): QuerySpec<{ items: T[]; cursor: string | null }> => ({
	ref: spec.ref,
	args: spec.args(cursor),
	parse: spec.page,
	remember: spec.remember,
})

/** The combined pages, bridged over what was shown while restarted pages reload. */
function view<T>(
	pages: Array<{ page: Page<T> }>,
	shown: T[] | null,
	id: (item: T) => string,
): Paged<T> {
	const combined = combine(
		pages.map((entry) => entry.page.get()),
		id,
	)
	if (!shown || combined.status !== "ready") return combined
	if (!combined.loadingMore && !combined.moreError) return combined
	return { ...combined, items: bridge(combined.items, shown, id), loadingMore: false }
}

export function observePages<T>(
	client: BackendClient,
	spec: PagedSpec<T>,
	options: ObserveOptions,
): Observed<Paged<T>> & { loadMore(): void } {
	const pages: Array<{ cursor: string | null; page: Page<T>; stop?: () => void }> = []
	let wanted = 1
	let snapshot: Paged<T> = { status: "loading" }
	let basis: unknown[] = []
	let active = false
	/** The rows on screen when pages restarted; kept through a failed reload until all answer. */
	let shown: T[] | null = null

	/** Recomputes the snapshot when a page changed: what is on screen until the next change. */
	const refresh = () => {
		const states: unknown[] = [shown, ...pages.map((entry) => entry.page.get())]
		if (states.length === basis.length && states.every((s, i) => s === basis[i])) return snapshot
		basis = states
		snapshot = view(pages, shown, spec.id)
		return snapshot
	}
	const onChange = () => {
		reconcile()
		refresh()
		store.emit()
	}
	const addPage = (cursor: string | null) => {
		const entry: (typeof pages)[number] = {
			cursor,
			page: observeQuery(client, pageSpec(spec, cursor), { ...options, hold: undefined }), // held by this one
		}
		pages.push(entry)
		if (active) entry.stop = entry.page.subscribe(onChange)
	}
	/**
	 * Keeps the chain whole: when a live change moves where a page ends, the pages after it restart
	 * from the new boundary (so nothing is skipped), then refill up to the number of pages asked for.
	 */
	const reconcile = () => {
		for (let i = 1; i < pages.length; i++) {
			const before = pages[i - 1]?.page.get()
			if (before?.status !== "ready") break
			if (before.data.cursor === pages[i]?.cursor) continue
			if (snapshot.status === "ready") shown = snapshot.items
			for (const dropped of pages.splice(i)) dropped.stop?.()
			break
		}
		const last = pages.at(-1)?.page.get()
		if (pages.length < wanted && last?.status === "ready" && last.data.cursor !== null)
			addPage(last.data.cursor)
		else if (pages.every((entry) => entry.page.get().status === "ready")) shown = null
	}
	// From the start, before anyone watches: a remembered first page is there for the first render,
	// where a list that began empty drew its loading state and then faded in.
	addPage(null)
	const store = lazyListeners(() => {
		active = true
		for (const entry of pages) entry.stop ??= entry.page.subscribe(onChange)
		return () => {
			active = false
			for (const entry of pages) {
				entry.stop?.()
				entry.stop = undefined
			}
		}
	}, options.hold)

	return {
		get: refresh,
		subscribe: store.subscribe,
		loadMore() {
			const last = pages.at(-1)?.page.get()
			if (!last) return
			if (last.status === "error") return last.retry()
			if (last.status !== "ready" || last.data.cursor === null) return
			wanted = pages.length + 1
			addPage(last.data.cursor)
			refresh()
			store.emit()
		},
	}
}
