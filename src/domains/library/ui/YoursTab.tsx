// The Library's own page: what is on its way in, a few rows it puts forward, then Everything, newest first.
// Searching or narrowing leaves the recipes that match, under what they were narrowed by.
import { useCallback, useEffect, useMemo, useState } from "react"
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { Button } from "@/design-system/primitives/button"
import { everythingCount, isNarrowed, NO_FILTER } from "../browse"
import { type LibraryPages, useCollections, useImports } from "../data"
import { recipeCountLine } from "../rules"
import { type Row, rowsFor } from "../tonight"
import type { Collection, LibraryRecipe } from "../types"
import { EmptyLibrary } from "./EmptyLibrary"
import { ActiveFilters } from "./LibraryFilters"
import { type Beside, isRead, RecipeGrid, RestOfLibrary } from "./RecipeGrid"
import { OnTheWay, onTheWay, RecipeRowOf, RowHeading } from "./RecipeRows"
import { RowsSkeleton } from "./Skeletons"
import { filterOf, filterSearch, type LibrarySearch } from "./search"

/** Nothing searched or narrowed: the rows are there, over all of the Library. */
export const browsing = (search: LibrarySearch) =>
	!search.q?.trim() && !isNarrowed(filterOf(search))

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

/** A recipe can stand in a row and in Everything: the one that was pressed is the one that is being read, and
 *  the arrow keys go on from there. */
function usePressed(beside: Beside | undefined, rows: Row[]) {
	const [pressed, setPressed] = useState<Row["id"] | "all">("all")
	const reading = beside?.reading
	const onRead = beside?.onRead
	const there = rows.some(
		(row) => row.id === pressed && row.recipes.some((r) => isRead(r, reading)),
	)
	const at = there ? pressed : "all"
	const reads = useMemo(() => {
		if (!onRead) return undefined
		const from = (place: Row["id"] | "all") => (recipeId: string) => {
			setPressed(place)
			onRead(recipeId)
		}
		return { quick: from("quick"), rested: from("rested"), trial: from("trial"), all: from("all") }
	}, [onRead])
	return useCallback(
		(place: Row["id"] | "all") =>
			reads && { reading: place === at ? reading : undefined, onRead: reads[place] },
		[reads, at, reading],
	)
}

export interface YoursTabProps {
	library: Extract<LibraryPages, { status: "ready" }>
	search: LibrarySearch
	/** The recipes the search and the filter leave. */
	visible: LibraryRecipe[]
	beside?: Beside
	onSearch(patch: LibrarySearch): void
	/** Opens Add a recipe, or the sheet for one in words. */
	onImport(inWords?: boolean): void
	onPick(recipe: { id: string; title: string }): void
}

interface EverythingProps
	extends Pick<YoursTabProps, "library" | "search" | "visible" | "onSearch" | "onPick"> {
	trial?: Collection
	beside?: Beside
}

/** All of them, or those that match, under how many there are. */
function Everything(props: EverythingProps) {
	const { library, search, visible, trial, beside, onSearch, onPick } = props
	const query = search.q ?? ""
	const filter = filterOf(search)
	const all = browsing(search)
	const count = everythingCount(visible.length, library.hasMore)
	const none = visible.length === 0 && !all
	const found = library.hasMore ? `${count} recipes` : recipeCountLine(visible.length)
	return (
		<section
			{...(none ? { "aria-label": "Recipes" } : { "aria-labelledby": "library-everything" })}
			className="flex flex-col gap-md"
		>
			<ActiveFilters filter={filter} onFilter={(next) => onSearch(filterSearch(next))} />
			{none ? (
				<EmptyState
					art="avocado"
					title="Nothing like that yet"
					action={
						<Button onClick={() => onSearch({ q: undefined, ...filterSearch(NO_FILTER) })}>
							Clear
						</Button>
					}
					className="pt-xl"
				/>
			) : (
				<>
					<RowHeading id="library-everything" count={all ? count : undefined}>
						{all ? "Everything" : found}
					</RowHeading>
					<RecipeGrid
						recipes={visible}
						view={search.view ?? "grid"}
						asked={JSON.stringify([query, filter])}
						trial={trial}
						screenfulFirst
						beside={beside}
						onPickCollections={onPick}
					/>
				</>
			)}
			<RestOfLibrary library={library} />
		</section>
	)
}

export function YoursTab(props: YoursTabProps) {
	const { library, search, visible, beside, onSearch, onPick } = props
	const collections = useCollections()
	const imports = useImports()
	const arriving = imports.status === "loading"
	const still = useStandStill(arriving)
	const now = Date.now()
	const coming = (
		<OnTheWay
			jobs={imports.status === "ready" ? onTheWay(imports.data) : []}
			now={now}
			onReview={(review) => onSearch({ review })}
			onElsewhere={() => props.onImport()}
		/>
	)
	const shelves = collections.status === "ready" ? collections.data : []
	const trial = shelves.find((collection) => collection.isTrial)
	const all = browsing(search)
	const rows = all ? rowsFor(library.items, trial, now) : []
	const besideAt = usePressed(beside, rows)
	if (library.items.every((recipe) => recipe.archived) && !library.hasMore) {
		if (arriving) return <RowsSkeleton rows={1} />
		if (imports.status === "ready" && onTheWay(imports.data).length > 0) return coming
		return <EmptyLibrary onImport={props.onImport} />
	}
	return (
		<div className={cn("flex flex-col gap-xl desktop:gap-xxl", still && "[overflow-anchor:none]")}>
			{!all ? null : collections.status === "loading" || arriving ? (
				<RowsSkeleton rows={rows.length} />
			) : (
				<>
					{coming}
					{rows.map((row, index) => (
						<RecipeRowOf
							key={row.id}
							{...{ row, trial }}
							beside={besideAt(row.id)}
							first={index === 0}
							onPickCollections={onPick}
						/>
					))}
				</>
			)}
			<Everything
				{...{ library, search, visible, trial, onSearch, onPick }}
				beside={besideAt("all")}
			/>
		</div>
	)
}
