// The Library (native CookbookView): your recipes (YoursTab) and your collections, on two tabs. Loads as
// a skeleton after a short grace. The route owns the URL (tab, view, query, filters, sheet, review) and
// passes it in; only the picker and the cookie stay local.
import { useEffect, useMemo, useState } from "react"
import { useRunAction } from "@/actions"
import { useSession } from "@/backend"
import { EmptyState } from "@/design-system/components/EmptyState"
import { PinnedRow } from "@/design-system/components/PinnedRow"
import { SkeletonGate } from "@/design-system/components/Skeleton"
import { useDesktopFrame } from "@/design-system/frame"
import { Button } from "@/design-system/primitives/button"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import { filterFacets, visibleRecipes } from "../browse"
import { type LibraryPages, useCollections, useLibrary } from "../data"
import type { FrameComponent } from "./CollectionScreen"
import { CollectionsTab } from "./CollectionsTab"
import { LibrarySheets } from "./LibrarySheets"
import { type LibraryTab, LibraryTabs } from "./LibraryTabs"
import {
	HeaderActions,
	LibraryToolbar,
	type LibraryToolbarProps,
	type LibraryView,
} from "./LibraryToolbar"
import { libraryOptions } from "./library-options"
import type { Beside } from "./RecipeGrid"
import type { LeaveGuard } from "./ReviewEditor"
import { CollectionsSkeleton, LibrarySkeleton } from "./Skeletons"
import { type Card, Surprise } from "./SurpriseMe"
import { cleanSearch, filterOf, filterSearch, type LibrarySearch } from "./search"
import { useCookie } from "./use-cookie"
import { browsing, YoursTab, type YoursTabProps } from "./YoursTab"

export type { LibrarySearch }

export interface LibraryScreenProps {
	search: LibrarySearch
	/** The next search; the route writes it to the URL. */
	onSearch(next: LibrarySearch): void
	/** The shell's frame; on the desktop the Library puts its tabs there, its search, and List or Grid. */
	Frame?: FrameComponent
	/** On the desktop a recipe reads beside the Library. */
	beside?: Beside
	/** The shell's card beside the page, where there is room for one: the cookie opens in it. */
	Card?: Card
	/** While a recipe reads over that card. */
	onReadClose?(): void
	/** Held by the route's blocker: asked before Back or a link leaves a review with edits. */
	leaveGuard?: LeaveGuard
}

/** Want to Try always exists once the Library opens (native ensures it on appear). A Library drawn
 *  before the session answers waits for it: a session that had ended has nothing to write to. */
function useEnsureTrial() {
	const { run } = useRunAction("ensure_trial_collection")
	const signedIn = useSession().status === "signedIn"
	useEffect(() => {
		if (signedIn) void run({})
	}, [run, signedIn])
}

/** Whether Add a recipe was asked for by its words alone; forgotten once it has closed. */
function useInWords(sheet: LibrarySearch["sheet"]) {
	const [inWords, setInWords] = useState(false)
	useEffect(() => {
		if (!sheet) setInWords(false)
	}, [sheet])
	return [inWords, setInWords] as const
}

export function LibraryScreen(props: LibraryScreenProps) {
	const { search, onSearch, Frame, beside, leaveGuard } = props
	useEnsureTrial()
	const library = useLibrary()
	const [inWords, setInWords] = useInWords(search.sheet)
	const [picking, setPicking] = useState<{ id: string; title: string } | null>(null)
	useClosedWhenHidden(setPicking, null)
	const set = (patch: LibrarySearch) => onSearch(cleanSearch({ ...search, ...patch }))
	const items = library.status === "ready" ? library.items : []
	const facets = useMemo(() => filterFacets(items), [items])
	const filter = filterOf(search)
	const visible = visibleRecipes(items, search.q ?? "", filter)
	const cookie = useCookie({ ...props, onSearch: set }, items, visible)
	const openImport = (words = false) => {
		setInWords(words)
		set({ sheet: "import" })
	}
	const newCollection = () => set({ sheet: "collection" })
	const tools: LibraryToolbarProps = {
		query: search.q ?? "",
		onQuery: (q) => set({ q }),
		facets,
		filter,
		onFilter: (next) => set(filterSearch(next)),
		view: search.view ?? "grid",
		onView: (view) => set({ view }),
		cookie: cookie.button,
		loading: library.status === "loading",
	}
	const tab: LibraryTab = search.tab ?? "yours"
	const yours = tab === "yours"
	const onTab = (next: LibraryTab) => set({ tab: next === "collections" ? next : undefined })
	const desktop = useDesktopFrame()
	const inPage = !(Frame && desktop)
	const page = (
		<div className="flex flex-col gap-lg px-xl desktop:px-lg desktop:pt-lg desktop:pb-xxl">
			{inPage ? <LibraryTabs {...{ tab, onTab }} room /> : null}
			{inPage && yours ? (
				<PinnedRow className="max-desktop:-mx-xl max-desktop:-mt-xs max-desktop:px-xl max-desktop:pt-xs max-desktop:pb-md">
					<LibraryToolbar {...tools} />
				</PinnedRow>
			) : null}
			<Contents
				{...{ library, search, visible, beside, tab }}
				view={tools.view}
				onSearch={set}
				onImport={openImport}
				onPick={setPicking}
				onNewCollection={newCollection}
			/>
			<LibrarySheets
				search={search}
				onSearch={set}
				leaveGuard={leaveGuard}
				inWords={inWords}
				Card={props.Card}
				onRead={beside?.onRead}
				picking={picking}
				onPicked={() => setPicking(null)}
			/>
			<Surprise {...cookie.opened} Card={props.Card} onRead={beside?.onRead} />
		</div>
	)
	return Frame ? (
		<Frame
			title="Library"
			tabs={<LibraryTabs {...{ tab, onTab }} />}
			actions={desktop && yours ? <HeaderActions {...tools} /> : undefined}
			options={libraryOptions(tools, () => openImport(), newCollection)}
		>
			{page}
		</Frame>
	) : (
		page
	)
}

interface ContentsProps extends Omit<YoursTabProps, "library"> {
	library: LibraryPages
	tab: LibraryTab
	view: LibraryView
	onNewCollection(): void
}

/** What the tab shows, or its skeleton. */
function Contents({ library, tab, view, onNewCollection, ...yours }: ContentsProps) {
	const collections = useCollections()
	const loading = library.status === "loading"
	if (library.status === "error")
		return <Trouble message={library.error.message} retry={library.retry} />
	if (tab === "yours")
		return (
			<SkeletonGate
				loading={loading}
				skeleton={<LibrarySkeleton view={view} rows={browsing(yours.search)} />}
			>
				{library.status === "ready" ? <YoursTab {...yours} library={library} /> : null}
			</SkeletonGate>
		)
	return (
		<SkeletonGate
			loading={loading || collections.status === "loading"}
			skeleton={<CollectionsSkeleton />}
		>
			<CollectionsTab
				recipes={library.status === "ready" ? library.items : []}
				collections={collections.status === "ready" ? collections.data : []}
				onNewCollection={onNewCollection}
			/>
		</SkeletonGate>
	)
}

const Trouble = ({ message, retry }: { message: string; retry(): void }) => (
	<EmptyState
		art="toast"
		title="Couldn't load your library"
		message={message}
		action={<Button onClick={retry}>Retry</Button>}
	/>
)
