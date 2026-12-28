// The Library's own page: the sentence and the cookie, what is on its way in, a few rows it puts forward,
// then Everything, newest first. Searching or narrowing leaves the sentence (so the choice can be taken back
// where it was made) and the recipes that match.
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { Button } from "@/design-system/primitives/button"
import { useFocusBack } from "@/lib/focus-kept"
import {
	everythingCount,
	type Facets,
	filterCount,
	isWish,
	type LibraryFilter,
	matchesFilter,
	matchesSearch,
	NO_FILTER,
	visibleRecipes,
} from "../browse"
import { type LibraryPages, useCollections, useImports } from "../data"
import { recipeCountLine } from "../rules"
import { ROOM_TO_CHOOSE, type Row, rowsFor } from "../tonight"
import type { Collection, LibraryRecipe } from "../types"
import { EmptyLibrary } from "./EmptyLibrary"
import { ActiveFilters } from "./LibraryFilters"
import { type Beside, isRead, RecipeGrid, RestOfLibrary } from "./RecipeGrid"
import { OnTheWay, onTheWay, RecipeRowOf, RowHeading } from "./RecipeRows"
import { Sentence } from "./Sentence"
import { RowsSkeleton } from "./Skeletons"
import { type Card, Surprise, SurpriseMe, useSurprise } from "./SurpriseMe"
import { filterOf, filterSearch, type LibrarySearch } from "./search"

/** Nothing searched or narrowed: the rows are there, over all of the Library. */
export const browsing = (search: LibrarySearch) =>
	!search.q?.trim() && filterCount(filterOf(search)) === 0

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
	facets: Facets
	beside?: Beside
	/** The shell's card beside the page, where there is room for one. */
	Card?: Card
	/** While a recipe reads over that card: the cookie takes its place. */
	onReadClose?(): void
	onSearch(patch: LibrarySearch): void
	/** Opens Add a recipe, or the sheet for one in words. */
	onImport(inWords?: boolean): void
	onPick(recipe: { id: string; title: string }): void
}

interface WishProps extends YoursTabProps {
	/** The recipes that are not archived. */
	live: LibraryRecipe[]
	/** Those the page shows. */
	visible: LibraryRecipe[]
}

/** The sentence, and the cookie that picks from what it leaves. */
function Wish(props: WishProps) {
	const { live, visible, search, beside, Card, onSearch, onReadClose } = props
	const filter = filterOf(search)
	const { dish, next, close } = useSurprise(live, visible)
	// The card beside the page holds one thing, the last one asked for.
	const adding = search.sheet === "import"
	if (adding && dish) close()
	const place = useRef<HTMLDivElement>(null)
	useFocusBack(place, dish ? "cookie" : null)
	const fits = (wish: LibraryFilter) =>
		live.some((recipe) => matchesSearch(recipe, search.q ?? "") && matchesFilter(recipe, wish))
	return (
		<div
			ref={place}
			className="flex flex-col gap-lg desktop:flex-row desktop:items-center desktop:gap-xl desktop:pt-sm"
		>
			<Sentence
				{...{ filter, fits }}
				facets={props.facets}
				onFilter={(next) => onSearch(filterSearch(next))}
			/>
			{visible.length > 1 ? (
				<SurpriseMe
					onPress={() => {
						if (adding) onSearch({ sheet: undefined })
						onReadClose?.()
						next?.()
					}}
				/>
			) : null}
			<Surprise
				// A window made narrow with a recipe open: the sheet waits until the recipe is closed.
				dish={adding || (!Card && onReadClose) ? undefined : dish}
				{...{ next, Card }}
				onClose={close}
				onRead={beside?.onRead}
			/>
		</div>
	)
}

interface EverythingProps
	extends Pick<YoursTabProps, "library" | "search" | "onSearch" | "onPick"> {
	visible: LibraryRecipe[]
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
	const { library, search, beside, onSearch, onPick } = props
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
	const live = library.items.filter((recipe) => !recipe.archived)
	const visible = visibleRecipes(library.items, search.q ?? "", filterOf(search))
	const rows = all ? rowsFor(library.items, trial, now) : []
	const besideAt = usePressed(beside, rows)
	if (live.length === 0 && !library.hasMore) {
		if (arriving) return <RowsSkeleton rows={1} />
		if (imports.status === "ready" && onTheWay(imports.data).length > 0) return coming
		return <EmptyLibrary onImport={props.onImport} />
	}
	const enough = live.length >= ROOM_TO_CHOOSE
	return (
		<div className={cn("flex flex-col gap-xl desktop:gap-xxl", still && "[overflow-anchor:none]")}>
			{(enough && !search.q?.trim()) || isWish(filterOf(search)) ? (
				<Wish {...props} {...{ live, visible }} />
			) : null}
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
