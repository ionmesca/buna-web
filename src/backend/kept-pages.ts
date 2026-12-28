// A paged list as it was left. A page that is drawn anew each time (no kept room, shell/kept.tsx) would
// load its pages again one after the other, over the place the person had in it. Here they stay, live,
// for KEPT_READS_HOLD_MS after their screen has gone, and are there in its first draw.
import { useMemo, useSyncExternalStore } from "react"
import { KEPT_READS_HOLD_MS, timedHold } from "./hold"
import { observePages, type Paged, type PagedSpec } from "./pages"
import { specKey } from "./query"
import { useBackend, useSession } from "./react"
import type { BackendRuntime } from "./runtime"

type Pages<T> = ReturnType<typeof observePages<T>>
interface Shelf {
	/** Whose lists these are; undefined until the session has said. */
	account?: string | null
	lists: Map<string, unknown>
}

const shelves = new WeakMap<BackendRuntime, Shelf>()

/** The lists kept for `account`; another account starts with none. */
function listsOf(runtime: BackendRuntime, account: string | null | undefined) {
	const shelf: Shelf = shelves.get(runtime) ?? { lists: new Map() }
	shelves.set(runtime, shelf)
	if (account === undefined) return shelf.lists
	if (shelf.account !== undefined && shelf.account !== account) shelf.lists = new Map()
	shelf.account = account
	return shelf.lists
}

function pagesOf<T>(
	runtime: BackendRuntime,
	spec: PagedSpec<T>,
	account: string | null | undefined,
): Pages<T> {
	const { client, clock, connection } = runtime
	const lists = listsOf(runtime, account)
	const name = specKey({ ref: spec.ref, args: spec.args(null), parse: spec.page })
	const kept = lists.get(name) as Pages<T> | undefined
	if (kept) return kept
	const drop = () => {
		if (lists.get(name) === pages) lists.delete(name)
	}
	const held = timedHold(clock, KEPT_READS_HOLD_MS)
	const hold = {
		// Another account's, or one that could not be read: the next visit asks again.
		active() {
			if (pages.get().status === "error") drop()
			return shelves.get(runtime)?.lists.get(name) === pages
		},
		start: (release: () => void) =>
			held.start(() => {
				release()
				drop()
			}),
	}
	const pages = observePages(client, spec, { connection, hold })
	lists.set(name, pages)
	return pages
}

/** `usePaginatedBackendQuery` for a page that people leave for what it lists, and come back to. */
export function useKeptPages<T>(spec: PagedSpec<T>): Paged<T> & { loadMore(): void } {
	const runtime = useBackend()
	const session = useSession()
	const account = session.status === "signedIn" ? session.user.id : undefined
	const gone = session.status === "signedOut"
	const pages = useMemo(
		() => pagesOf(runtime, spec, gone ? null : account),
		[runtime, spec, account, gone],
	)
	const state = useSyncExternalStore(pages.subscribe, pages.get, pages.get)
	return { ...state, loadMore: pages.loadMore }
}
