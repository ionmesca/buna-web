// Recipes as a grid of cards or a list of rows, each with its ⋯ menu; in-flight imports lead the
// grid in the cards' own footprint (import-card.md). Phone: two columns, 12 apart and 20 down;
// desktop: as many 190 px columns as fit (web prototype). Like native's lazy grid, only the cards
// near the screen are drawn: a page's worth first, a page more as the end comes within reach. A card
// is drawn again only when what it shows changes: a live answer that repeats the remembered one, a
// later page, or a ticking clock leaves the cards already drawn alone.
// A card that is added, archived or taken out moves with ListMotion; typing in the search, List or
// Grid, and a further page show at once.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { SkeletonCard } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { LIBRARY_PAGE, type LibraryPages } from "../data"
import type { Collection, ImportJob, LibraryRecipe } from "../types"
import { ImportCard } from "./ImportCard"
import { RecipeCard, RecipeRow } from "./RecipeCard"
import { RecipeMenu } from "./RecipeMenu"

export const GRID =
	"grid grid-cols-2 gap-x-md gap-y-[20px] desktop:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] desktop:gap-x-lg"

export interface RecipeGridProps {
	recipes: LibraryRecipe[]
	view: "grid" | "list"
	/** The words searched for: each letter is another list, which shows at once. */
	query?: string
	/** Imports in flight, at the head of the grid. */
	imports?: ImportJob[]
	now: number
	/** The household's Want to Try, for the menu's toggle. */
	trial?: Collection
	/** On a collection page, for "Remove from <name>". */
	collection?: { id: string; name: string }
	onReview(jobId: string): void
	onPickCollections(recipe: { id: string; title: string }): void
}

/** How far below the screen the next page of cards is drawn: about two screens. */
const AHEAD = "0px 0px 1600px 0px"

/** The element the page scrolls in (the shell's <main> on desktop), or null for the window. */
function scroller(node: HTMLElement): HTMLElement | null {
	for (let at = node.parentElement; at; at = at.parentElement) {
		const { overflowY } = getComputedStyle(at)
		if ((overflowY === "auto" || overflowY === "scroll") && at.scrollHeight > at.clientHeight)
			return at
	}
	return null
}

/**
 * How many of `total` to draw: a page, then a page more each time the end mark comes within
 * `AHEAD` of the screen. Search and filters still work over every recipe; only drawing waits.
 */
function useDrawn(total: number): { drawn: number; end: (node: HTMLElement | null) => void } {
	const [drawn, setDrawn] = useState(LIBRARY_PAGE)
	const [mark, end] = useState<HTMLElement | null>(null)
	const observable = typeof IntersectionObserver !== "undefined"
	useEffect(() => {
		if (!mark || drawn >= total || !observable) return
		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry?.isIntersecting) setDrawn((count) => count + LIBRARY_PAGE)
			},
			{ root: scroller(mark), rootMargin: AHEAD },
		)
		observer.observe(mark)
		return () => observer.disconnect()
	}, [mark, drawn, total, observable])
	return { drawn: observable ? drawn : total, end }
}

type PickCollections = RecipeGridProps["onPickCollections"]

interface ItemProps {
	recipe: LibraryRecipe
	view: "grid" | "list"
	/** The household's Want to Try and whether this recipe is in it. */
	trialId?: string
	filed: boolean
	collectionId?: string
	collectionName?: string
	/** Stable across the grid's renders, so it never redraws a card. */
	onPickCollections: PickCollections
}

/** Every field of a Library recipe: a new field doesn't compile until it is listed here. */
const SHOWN = {
	id: true,
	title: true,
	slug: true,
	imageUrl: true,
	minutes: true,
	cuisine: true,
	tags: true,
	timesMade: true,
	lastMadeAt: true,
	addedAt: true,
	archived: true,
} as const satisfies Record<keyof LibraryRecipe, true>
const FIELDS = Object.keys(SHOWN) as (keyof LibraryRecipe)[]

const sameRecipe = (a: LibraryRecipe, b: LibraryRecipe) =>
	a === b ||
	FIELDS.every((field) =>
		field === "tags"
			? a.tags.length === b.tags.length && a.tags.every((tag, index) => tag === b.tags[index])
			: a[field] === b[field],
	)

const sameItem = (a: ItemProps, b: ItemProps) =>
	sameRecipe(a.recipe, b.recipe) &&
	a.view === b.view &&
	a.trialId === b.trialId &&
	a.filed === b.filed &&
	a.collectionId === b.collectionId &&
	a.collectionName === b.collectionName &&
	a.onPickCollections === b.onPickCollections

/** One recipe as a card or a row, with its ⋯ menu. */
const Item = memo(function Item(props: ItemProps) {
	const { recipe, view, collectionId, collectionName } = props
	const menu = (
		<RecipeMenu
			recipeId={recipe.id}
			title={recipe.title}
			on={view === "list" ? "row" : "photo"}
			archived={recipe.archived}
			trial={props.trialId ? { collectionId: props.trialId, filed: props.filed } : undefined}
			collection={
				collectionId && collectionName !== undefined
					? { id: collectionId, name: collectionName }
					: undefined
			}
			onPickCollections={() => props.onPickCollections(recipe)}
		/>
	)
	if (view === "list") return <RecipeRow recipe={recipe} menu={menu} />
	return (
		<li {...listItem(recipe.id)} className="min-w-0">
			<RecipeCard recipe={recipe} menu={menu} />
		</li>
	)
}, sameItem)

/** `callback` behind one function that never changes, so memoized cards don't redraw for it. */
function useSteady<A extends unknown[]>(callback: (...args: A) => void): (...args: A) => void {
	const latest = useRef(callback)
	useLayoutEffect(() => {
		latest.current = callback
	})
	return useCallback((...args: A) => latest.current(...args), [])
}

export function RecipeGrid(props: RecipeGridProps) {
	const { recipes: all, view, query = "", imports = [], now, trial, collection } = props
	const { drawn, end } = useDrawn(all.length)
	const recipes = drawn < all.length ? all.slice(0, drawn) : all
	const onPickCollections = useSteady(props.onPickCollections)
	// A new Set only when the backend answers with a new list of Want to Try's recipes.
	const filed = useMemo(() => new Set(trial?.recipeIds), [trial?.recipeIds])
	const endMark =
		drawn < all.length ? <li ref={end} aria-hidden className="col-span-full h-px" /> : null
	const items = recipes.map((recipe) => (
		<Item
			key={recipe.id}
			recipe={recipe}
			view={view}
			trialId={trial?.id}
			filed={filed.has(recipe.id)}
			collectionId={collection?.id}
			collectionName={collection?.name}
			onPickCollections={onPickCollections}
		/>
	))
	const pending = imports.filter((job) => job.status !== "saved" && job.status !== "cancelled")
	const scope = `${view} ${drawn} ${query}`
	const keys = recipes.map((recipe) => recipe.id)
	if (view === "list")
		return (
			<ListMotion order={keys} scope={scope}>
				<ul className="flex flex-col divide-y divide-divider">
					{items}
					{endMark}
				</ul>
			</ListMotion>
		)
	return (
		<ListMotion layout="grid" order={[...pending.map((job) => job.id), ...keys]} scope={scope}>
			<ul className={GRID}>
				{pending.map((job) => (
					<li key={job.id} {...listItem(job.id)} className="min-w-0">
						<ImportCard job={job} now={now} onReview={props.onReview} />
					</li>
				))}
				{items}
				{endMark}
			</ul>
		</ListMotion>
	)
}

export function GridSkeleton({ className }: { className?: string }) {
	return (
		<div className={cn(GRID, className)}>
			{[0, 1, 2, 3, 4, 5].map((index) => (
				<SkeletonCard key={index} />
			))}
		</div>
	)
}

/** Under a grid whose later pages failed: the recipes past this point didn't come, and Retry. */
export function RestOfLibrary({ library }: { library: LibraryPages }) {
	if (library.status !== "ready" || !library.moreError) return null
	return (
		<div role="alert" className="flex items-center justify-between gap-md">
			<p className="text-subtitle text-label-secondary">Couldn't load the rest of your library</p>
			<Button
				variant="ordinary"
				size="sm"
				className="pointer-coarse:min-h-(--touch-target)"
				onClick={library.loadMore}
			>
				Retry
			</Button>
		</div>
	)
}
