// Recipes as a grid of cards or a list of rows, each with its ⋯ menu, which also opens on a
// right-click or a long press; in-flight imports lead the grid in the cards' own footprint
// (import-card.md). Like native's lazy grid, only the cards near the screen are drawn: a page's worth
// first, a page more as the end comes within reach. A card is drawn again only when what it shows
// changes: a live answer that repeats the remembered one, a later page, or a ticking clock leaves the
// cards already drawn alone. A card that is added, archived or taken out moves with ListMotion; typing
// in the search, a filter, List or Grid, and a further page show at once.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { useDesktopFrame } from "@/design-system/frame"
import { Button } from "@/design-system/primitives/button"
import { RecipeMenuArea } from "@/domains/recipe"
import { LIBRARY_PAGE, type LibraryPages } from "../data"
import type { Collection, ImportJob, LibraryRecipe } from "../types"
import { ImportCard } from "./ImportCard"
import { GRID, ROWS } from "./layout"
import { RecipeCard, RecipeRow } from "./RecipeCard"
import { RecipeMenu, recipeMenuTarget } from "./RecipeMenu"

export interface RecipeGridProps {
	recipes: LibraryRecipe[]
	view: "grid" | "list"
	/** What was asked for, the words and the filters: each letter and each filter is another list,
	 *  which shows at once. */
	asked?: string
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
	// What scrolls changes with the frame, so the watch starts again.
	const desktop = useDesktopFrame()
	const observable = typeof IntersectionObserver !== "undefined"
	// biome-ignore lint/correctness/useExhaustiveDependencies: `desktop` chooses the scroller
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
	}, [mark, drawn, total, observable, desktop])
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
	drawn: true,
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

const verbsOf = (props: Omit<ItemProps, "view">) => ({
	recipeId: props.recipe.id,
	archived: props.recipe.archived,
	trial: props.trialId ? { collectionId: props.trialId, filed: props.filed } : undefined,
	collection:
		props.collectionId && props.collectionName !== undefined
			? { id: props.collectionId, name: props.collectionName }
			: undefined,
	onPickCollections: () => props.onPickCollections(props.recipe),
})

/** One recipe as a card or a row, with its ⋯ menu. */
const Item = memo(function Item({ view, ...props }: ItemProps) {
	const { recipe } = props
	const picture = recipe.imageUrl && !recipe.drawn ? "photo" : "pale"
	const menu = (
		<RecipeMenu title={recipe.title} on={view === "list" ? "row" : picture} {...verbsOf(props)} />
	)
	return (
		<li {...listItem(recipe.id)} data-menu-for={recipe.id} className="min-w-0">
			{view === "list" ? (
				<RecipeRow recipe={recipe} menu={menu} />
			) : (
				<RecipeCard recipe={recipe} menu={menu} />
			)}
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
	const { recipes: all, view, asked = "", imports = [], now, trial, collection } = props
	const { drawn, end } = useDrawn(all.length)
	const recipes = drawn < all.length ? all.slice(0, drawn) : all
	const onPickCollections = useSteady(props.onPickCollections)
	// A new Set only when the backend answers with a new list of Want to Try's recipes.
	const filed = useMemo(() => new Set(trial?.recipeIds), [trial?.recipeIds])
	const endMark =
		drawn < all.length ? <li ref={end} aria-hidden className="col-span-full h-px" /> : null
	const itemProps = (recipe: LibraryRecipe) => ({
		recipe,
		trialId: trial?.id,
		filed: filed.has(recipe.id),
		collectionId: collection?.id,
		collectionName: collection?.name,
		onPickCollections,
	})
	const items = recipes.map((recipe) => <Item key={recipe.id} view={view} {...itemProps(recipe)} />)
	const targetOf = (id: string) => {
		const recipe = all.find((each) => each.id === id)
		return recipe && recipeMenuTarget(verbsOf(itemProps(recipe)))
	}
	const pending = imports.filter((job) => job.status !== "saved" && job.status !== "cancelled")
	const scope = `${view} ${drawn} ${asked}`
	const keys = recipes.map((recipe) => recipe.id)
	if (view === "list")
		return (
			<RecipeMenuArea targetOf={targetOf}>
				<ListMotion order={keys} scope={scope}>
					<ul className={ROWS}>
						{items}
						{endMark}
					</ul>
				</ListMotion>
			</RecipeMenuArea>
		)
	return (
		<RecipeMenuArea targetOf={targetOf}>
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
		</RecipeMenuArea>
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
