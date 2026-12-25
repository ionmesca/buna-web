// The Library (native CookbookView): search and filters, the rail of shelves, then Everything,
// newest first, with imports in flight at its head. Searching or filtering hides the rail. Loads
// as a skeleton after a short grace; an empty Library shows its doors. The route owns the URL
// (view, query, filters, sheet, review) and passes it in; only the picker stays local.
import { useEffect, useMemo, useState } from "react"
import { useRunAction } from "@/actions"
import { EmptyState } from "@/design-system/components/EmptyState"
import { LayoutSwitch } from "@/design-system/components/LayoutSwitch"
import { SkeletonGate } from "@/design-system/components/Skeleton"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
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
import { FilterDrawer } from "./FilterDrawer"
import type { ImportMode } from "./ImportSheet"
import { LibrarySheets } from "./LibrarySheets"
import { LibraryToolbar, type LibraryView } from "./LibraryToolbar"
import { GridSkeleton, RecipeGrid, RestOfLibrary } from "./RecipeGrid"
import type { LeaveGuard } from "./ReviewEditor"
import { Shelves } from "./Shelves"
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

/** Want to Try always exists once the Library opens (native ensures it on appear). */
function useEnsureTrial() {
	const { run } = useRunAction("ensure_trial_collection")
	useEffect(() => {
		void run({})
	}, [run])
}

export function LibraryScreen({ search, onSearch, Frame, leaveGuard }: LibraryScreenProps) {
	useEnsureTrial()
	const library = useLibrary()
	const [filtersOpen, setFiltersOpen] = useState(false)
	const [importMode, setImportMode] = useState<ImportMode>("link")
	const [picking, setPicking] = useState<{ id: string; title: string } | null>(null)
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
		<div className="flex flex-col gap-lg px-lg pt-sm pb-[calc(var(--chrome-height)+var(--chrome-bottom-inset)+var(--spacing-xl))] desktop:pt-lg desktop:pb-xxl">
			<LibraryToolbar
				query={search.q ?? ""}
				onQuery={(q) => set({ q })}
				filter={filter}
				onFilter={setFilter}
				onOpenFilters={() => setFiltersOpen(true)}
				view={search.view ?? "grid"}
				onView={(view) => set({ view })}
			/>
			{library.status === "error" ? (
				<EmptyState
					art="toast"
					title="Couldn't load your library"
					message={library.error.message}
					action={<Button onClick={library.retry}>Retry</Button>}
				/>
			) : (
				<SkeletonGate loading={library.status === "loading"} skeleton={<GridSkeleton />}>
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
			<FilterDrawer
				open={filtersOpen}
				onOpenChange={setFiltersOpen}
				facets={facets}
				filter={filter}
				onChange={setFilter}
			/>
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
	if (library.status !== "ready") return null
	const now = Date.now()
	const jobs = imports.status === "ready" ? imports.data : []
	const shelves = collections.status === "ready" ? collections.data : []
	const query = search.q ?? ""
	const browsing = !query.trim() && filterCount(filter) === 0
	// Doors alone only when there is nothing at all; with only archived recipes the rail stays, so
	// Archived (and Restore) can still be reached.
	const nothing = library.items.length === 0 && jobs.length === 0 && !library.hasMore
	if (nothing && browsing) return <EmptyLibrary onImport={onImport} />
	const visible = visibleRecipes(library.items, query, filter)
	return (
		<div className="flex flex-col gap-xl">
			{/* The rail waits for its shelves, so a late Imports card never shifts a snapped rail. */}
			{browsing && collections.status !== "loading" && imports.status !== "loading" ? (
				<Shelves
					recipes={library.items}
					collections={shelves}
					imports={jobs}
					now={now}
					onNewCollection={() => onSearch({ sheet: "collection" })}
				/>
			) : null}
			<section aria-labelledby="library-everything" className="flex flex-col gap-md">
				<h2 id="library-everything" className="px-0.5 text-group-label text-label-secondary">
					Everything · {everythingCount(visible.length, library.hasMore)}
				</h2>
				{visible.length === 0 && !browsing ? (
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
						imports={browsing ? jobs : []}
						now={now}
						trial={shelves.find((collection) => collection.isTrial)}
						onReview={(review) => onSearch({ review })}
						onPickCollections={onPick}
					/>
				)}
				<RestOfLibrary library={library} />
			</section>
		</div>
	)
}
