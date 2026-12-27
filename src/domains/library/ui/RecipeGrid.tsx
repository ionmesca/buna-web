// Recipes as a grid of cards or a list of rows, each with a ⋯ that opens the one menu they share, as
// a right-click or a long press does; in-flight imports lead the grid in the cards' own footprint
// (import-card.md). Like native's lazy grid, only the cards near the screen are drawn (useDrawn). A
// card is drawn again only when what it shows changes: a live answer that repeats the remembered one,
// a later page, or a ticking clock leaves the cards already drawn alone. A card that is added, archived
// or taken out moves with ListMotion; typing in the search, a filter, List or Grid, and a further page
// show at once.
import { type ComponentProps, memo } from "react"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { Button } from "@/design-system/primitives/button"
import { RecipeMenuArea } from "@/domains/recipe"
import type { LibraryPages } from "../data"
import type { Collection, ImportJob, LibraryRecipe } from "../types"
import { ImportCard } from "./ImportCard"
import { GRID, ROWS } from "./layout"
import { RecipeCard, RecipeRow } from "./RecipeCard"
import { RecipeMenuButton } from "./RecipeMenu"
import { Reserved, SCREENFUL, useDrawn } from "./useDrawn"

/** A recipe read beside the list: which one, and how to open another there. */
export interface Beside {
	reading?: string
	onRead(recipeId: string): void
}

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
	/** On a phone, one screenful before the rest (useDrawn): for a page that opens at its top. */
	screenfulFirst?: boolean
	/** Reads a recipe beside the list (desktop). */
	beside?: Beside
	onReview(jobId: string): void
	onPickCollections(recipe: { id: string; title: string }): void
}

/** A link from outside can name a recipe by its slug. */
const isRead = ({ id, slug }: LibraryRecipe, reading?: string) =>
	reading !== undefined && (id === reading || slug === reading)

interface ItemProps {
	recipe: LibraryRecipe
	view: "grid" | "list"
	reading: boolean
	/** On the first screenful: its photo is there when the page is. */
	soon: boolean
	onRead?(recipeId: string): void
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

/** One recipe as a card or a row, with its ⋯. */
const Item = memo(
	function Item({ view, recipe, reading, soon, onRead }: ItemProps) {
		const picture = recipe.imageUrl && !recipe.drawn ? "photo" : "pale"
		const Shape = view === "list" ? RecipeRow : RecipeCard
		return (
			<li {...listItem(recipe.id)} data-menu-for={recipe.id} className="min-w-0">
				<Shape
					{...{ recipe, reading, soon, onRead }}
					menu={<RecipeMenuButton title={recipe.title} on={view === "list" ? "row" : picture} />}
				/>
			</li>
		)
	},
	(a, b) =>
		sameRecipe(a.recipe, b.recipe) &&
		a.view === b.view &&
		a.reading === b.reading &&
		a.soon === b.soon &&
		a.onRead === b.onRead,
)

type RecipeOf = ComponentProps<typeof RecipeMenuArea>["recipeOf"]

export function RecipeGrid(props: RecipeGridProps) {
	const { recipes: all, view, asked = "", imports = [], now, trial, collection } = props
	const { screenfulFirst = false } = props
	const { drawn, reserved, end } = useDrawn(all.length, screenfulFirst)
	const recipes = drawn < all.length ? all.slice(0, drawn) : all
	const endMark =
		drawn < all.length ? (
			<>
				<li ref={end} aria-hidden className="col-span-full h-px" />
				<Reserved count={reserved} view={view} />
			</>
		) : null
	const { reading, onRead } = props.beside ?? {}
	const items = recipes.map((recipe, index) => (
		<Item
			key={recipe.id}
			reading={isRead(recipe, reading)}
			soon={index < SCREENFUL}
			{...{ view, recipe, onRead }}
		/>
	))
	/** What the menu of one of them says and does, worked out when it is asked for. */
	const recipeOf = (id: string): ReturnType<RecipeOf> => {
		const recipe = all.find((each) => each.id === id)
		if (!recipe) return undefined
		const trialId = trial?.id
		return {
			title: recipe.title,
			context: {
				recipeId: id,
				from: "library",
				archived: recipe.archived,
				trial: trialId ? { collectionId: trialId, filed: trial.recipeIds.includes(id) } : undefined,
				collection,
			},
			onOpen: { collections: () => props.onPickCollections(recipe) },
		}
	}
	const pending = imports.filter((job) => job.status !== "saved" && job.status !== "cancelled")
	const scope = `${view} ${drawn} ${asked}`
	const keys = recipes.map((recipe) => recipe.id)
	if (view === "list")
		return (
			<RecipeMenuArea recipeOf={recipeOf}>
				<ListMotion order={keys} scope={scope}>
					<ul className={ROWS}>
						{items}
						{endMark}
					</ul>
				</ListMotion>
			</RecipeMenuArea>
		)
	return (
		<RecipeMenuArea recipeOf={recipeOf}>
			<ListMotion layout="grid" order={[...pending.map((job) => job.id), ...keys]} scope={scope}>
				<ul className={GRID} data-cards>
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
