// The Library (native CookbookView): search and filters, the rail of shelves, then Everything,
// newest first, with imports in flight at its head. Searching or filtering hides the rail. Loads
// as a skeleton after a short grace; an empty Library shows its doors. The route owns the URL
// (view, query, filters, sheet, review) and passes it in; only the picker stays local.
import { useEffect, useMemo, useState } from "react"
import { useRunAction } from "@/actions"
import { useSession } from "@/backend"
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { LayoutSwitch } from "@/design-system/components/LayoutSwitch"
import { PinnedRow } from "@/design-system/components/PinnedRow"
import { SkeletonGate } from "@/design-system/components/Skeleton"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import {
	everythingCount,
	filterCount,
	filterFacets,
	type LibraryFilter,
	visibleRecipes,
} from "../browse"
import { type LibraryPages, useCollections, useImports, useLibrary } from "../data"
import { ActionLink } from "./ActionLink"
import type { FrameComponent } from "./CollectionScreen"
import { EmptyLibrary } from "./EmptyLibrary"
import type { ImportMode } from "./ImportSheet"
import { LibrarySheets } from "./LibrarySheets"
import { LibraryToolbar, type LibraryView } from "./LibraryToolbar"
import { HEADING } from "./layout"
import { RecipeGrid, RestOfLibrary } from "./RecipeGrid"
import type { LeaveGuard } from "./ReviewEditor"
import { Shelves } from "./Shelves"
import { LibrarySkeleton, ShelvesSkeleton } from "./Skeletons"
import { cleanSearch, filterOf, filterSearch, type LibrarySearch } from "./search"

export type { LibrarySearch }

export interface LibraryScreenProps {
	search: LibrarySearch
	/** The next search; the route writes it to the URL. */
	onSearch(next: LibrarySearch): void
	/** The shell's frame; the Library puts List or Grid (desktop) and its Activity door there. */
	Frame?: FrameComponent
	/** Held by the route's blocker: asked before Back or a link leaves a review with edits. */
	leaveGuard?: LeaveGuard
}

/** The Activity door (native's history button in the Library's top bar). */
function ActivityLink() {
	return (
		<ActionLink
			href="/library/activity"
			action="open_activity"
			aria-label="Activity"
			data-tip=""
			className="press-scale hover-wash grid size-(--touch-target) shrink-0 place-items-center rounded-full text-label-secondary pointer-fine:size-(--icon-button)"
		>
			<Icon name="history" />
		</ActionLink>
	)
}

/** The desktop header's List or Grid, then the Activity door (phones keep the switch by search). */
function HeaderActions({ view, onView }: { view: LibraryView; onView(view: LibraryView): void }) {
	return (
		<>
			<LayoutSwitch value={view} onValueChange={onView} className="max-desktop:hidden" />
			<ActivityLink />
		</>
	)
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

export function LibraryScreen({ search, onSearch, Frame, leaveGuard }: LibraryScreenProps) {
	useEnsureTrial()
	const library = useLibrary()
	const [importMode, setImportMode] = useState<ImportMode>("link")
	const [picking, setPicking] = useState<{ id: string; title: string } | null>(null)
	useClosedWhenHidden(setPicking, null)
	const set = (patch: LibrarySearch) => onSearch(cleanSearch({ ...search, ...patch }))
	const filter = filterOf(search)
	const setFilter = (next: LibraryFilter) => set(filterSearch(next))
	const items = library.status === "ready" ? library.items : []
	const facets = useMemo(() => filterFacets(items), [items])
	const openImport = (mode: ImportMode) => {
		setImportMode(mode)
		set({ sheet: "import" })
	}
	const page = (
		<div className="flex flex-col gap-lg px-xl desktop:px-lg desktop:pt-lg desktop:pb-xxl">
			<PinnedRow className="max-desktop:-mx-xl max-desktop:-mb-sm max-desktop:px-xl max-desktop:pb-md">
				<LibraryToolbar
					query={search.q ?? ""}
					onQuery={(q) => set({ q })}
					facets={facets}
					filter={filter}
					onFilter={setFilter}
					view={search.view ?? "grid"}
					onView={(view) => set({ view })}
				/>
			</PinnedRow>
			{library.status === "error" ? (
				<EmptyState
					art="toast"
					title="Couldn't load your library"
					message={library.error.message}
					action={<Button onClick={library.retry}>Retry</Button>}
				/>
			) : (
				<SkeletonGate
					loading={library.status === "loading"}
					skeleton={<LibrarySkeleton view={search.view ?? "grid"} rail={browsing(search)} />}
				>
					<LibraryBody
						library={library}
						search={search}
						filter={filter}
						onSearch={set}
						onImport={openImport}
						onPick={setPicking}
					/>
				</SkeletonGate>
			)}
			<LibrarySheets
				search={search}
				onSearch={set}
				leaveGuard={leaveGuard}
				importMode={importMode}
				picking={picking}
				onPicked={() => setPicking(null)}
			/>
		</div>
	)
	return Frame ? (
		<Frame
			title="Library"
			actions={<HeaderActions view={search.view ?? "grid"} onView={(view) => set({ view })} />}
		>
			{page}
		</Frame>
	) : (
		page
	)
}

/** Nothing searched or filtered: the rail is there, over all of the Library. */
const browsing = (search: LibrarySearch) => !search.q?.trim() && filterCount(filterOf(search)) === 0

/** Imports answer after the recipes, and go above them. A Library come back to already stands where
 *  it was left, so the browser must not push it down by their height as they arrive. */
function useStandStill(arriving: boolean) {
	const [still, setStill] = useState(arriving)
	useEffect(() => {
		if (arriving) return
		const frame = requestAnimationFrame(() => setStill(false))
		return () => cancelAnimationFrame(frame)
	}, [arriving])
	return still
}

interface LibraryBodyProps {
	library: LibraryPages
	search: LibrarySearch
	filter: LibraryFilter
	onSearch(patch: LibrarySearch): void
	onImport(mode: ImportMode): void
	onPick(recipe: { id: string; title: string }): void
}

function LibraryBody({ library, search, filter, onSearch, onImport, onPick }: LibraryBodyProps) {
	const collections = useCollections()
	const imports = useImports()
	const still = useStandStill(imports.status === "loading")
	if (library.status !== "ready") return null
	const now = Date.now()
	const jobs = imports.status === "ready" ? imports.data : []
	const shelves = collections.status === "ready" ? collections.data : []
	const query = search.q ?? ""
	const all = browsing(search)
	// Doors alone only when there is nothing at all; with only archived recipes the rail stays, so
	// Archived (and Restore) can still be reached.
	const nothing = library.items.length === 0 && jobs.length === 0 && !library.hasMore
	if (nothing && all) return <EmptyLibrary onImport={onImport} />
	const visible = visibleRecipes(library.items, query, filter)
	return (
		<div className={cn("flex flex-col gap-xl", still && "[overflow-anchor:none]")}>
			{/* The rail waits for its shelves, so a late Imports card never shifts a snapped rail. */}
			{!all ? null : collections.status === "loading" || imports.status === "loading" ? (
				<ShelvesSkeleton />
			) : (
				<Shelves
					recipes={library.items}
					collections={shelves}
					imports={jobs}
					now={now}
					onNewCollection={() => onSearch({ sheet: "collection" })}
				/>
			)}
			<section aria-labelledby="library-everything" className="flex flex-col gap-md">
				<h2 id="library-everything" className={HEADING}>
					Everything
					<span className="font-normal text-label-secondary tabular">
						{` · ${everythingCount(visible.length, library.hasMore)}`}
					</span>
				</h2>
				{visible.length === 0 && !all ? (
					<EmptyState
						art="colander"
						title="No matches"
						message="Try a different search, or clear your filters."
						className="pt-xl"
					/>
				) : visible.length === 0 && jobs.length === 0 && !library.hasMore ? (
					<EmptyLibrary onImport={onImport} />
				) : (
					<RecipeGrid
						recipes={visible}
						view={search.view ?? "grid"}
						asked={JSON.stringify([query, filter])}
						imports={all ? jobs : []}
						now={now}
						trial={shelves.find((collection) => collection.isTrial)}
						screenfulFirst
						onReview={(review) => onSearch({ review })}
						onPickCollections={onPick}
					/>
				)}
				<RestOfLibrary library={library} />
			</section>
		</div>
	)
}
