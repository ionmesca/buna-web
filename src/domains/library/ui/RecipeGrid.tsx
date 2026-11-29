// Recipes as a grid of cards or a list of rows, each with its ⋯ menu; in-flight imports lead the
// grid in the cards' own footprint (import-card.md). Phone: two columns, 12 apart and 20 down;
// desktop: as many 190 px columns as fit (web prototype). Like native's lazy grid, only the cards
// near the screen are drawn: a page's worth first, a page more as the end comes within reach.
import { type ReactNode, useEffect, useState } from "react"
import { cn } from "@/design-system/cn"
import { SkeletonCard } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { LIBRARY_PAGE, type LibraryPages } from "../data"
import type { Collection, ImportJob, LibraryRecipe } from "../types"
import { ImportCard } from "./ImportCard"
import { RecipeCard, RecipeRow } from "./RecipeCard"
import { RecipeMenu, useDesktop } from "./RecipeMenu"

export const GRID =
	"grid grid-cols-2 gap-x-md gap-y-[20px] desktop:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] desktop:gap-x-lg"

export interface RecipeGridProps {
	recipes: LibraryRecipe[]
	view: "grid" | "list"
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

export function RecipeGrid(props: RecipeGridProps) {
	const { recipes: all, view, imports = [], now, trial, collection } = props
	const desktop = useDesktop()
	const { drawn, end } = useDrawn(all.length)
	const recipes = drawn < all.length ? all.slice(0, drawn) : all
	const endMark =
		drawn < all.length ? <li ref={end} aria-hidden className="col-span-full h-px" /> : null
	const menu = (recipe: LibraryRecipe, on: "photo" | "row"): ReactNode => (
		<RecipeMenu
			recipeId={recipe.id}
			title={recipe.title}
			on={on}
			desktop={desktop}
			archived={recipe.archived}
			trial={
				trial ? { collectionId: trial.id, filed: trial.recipeIds.includes(recipe.id) } : undefined
			}
			collection={collection}
			onPickCollections={() => props.onPickCollections(recipe)}
		/>
	)
	const pending = imports.filter((job) => job.status !== "saved" && job.status !== "cancelled")
	if (view === "list")
		return (
			<ul className="flex flex-col divide-y divide-divider">
				{recipes.map((recipe) => (
					<RecipeRow key={recipe.id} recipe={recipe} menu={menu(recipe, "row")} />
				))}
				{endMark}
			</ul>
		)
	return (
		<ul className={GRID}>
			{pending.map((job) => (
				<li key={job.id} className="min-w-0">
					<ImportCard job={job} now={now} onReview={props.onReview} />
				</li>
			))}
			{recipes.map((recipe) => (
				<li key={recipe.id} className="min-w-0">
					<RecipeCard recipe={recipe} menu={menu(recipe, "photo")} />
				</li>
			))}
			{endMark}
		</ul>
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
		<div role="alert" className="flex items-center justify-between gap-md px-0.5">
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
