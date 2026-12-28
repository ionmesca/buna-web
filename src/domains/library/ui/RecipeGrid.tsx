// Recipes as a grid of cards or a list of rows, each with a ⋯ that opens the one menu they share, as
// a right-click or a long press does. Like native's lazy grid, only the cards near the screen are drawn (useDrawn). A
// card is drawn again only when what it shows changes: a live answer that repeats the remembered one,
// a later page, or a ticking clock leaves the cards already drawn alone. A card that is added, archived
// or taken out moves with ListMotion; typing in the search, a filter, List or Grid, and a further page
// show at once.
import { type ComponentProps, memo } from "react"
import { cn } from "@/design-system/cn"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { Button } from "@/design-system/primitives/button"
import { RecipeMenuArea } from "@/domains/recipe"
import type { LibraryPages } from "../data"
import type { Collection, LibraryRecipe } from "../types"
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
	/** The household's Want to Try, for the menu's toggle. */
	trial?: Collection
	/** On a collection page, for "Remove from <name>". */
	collection?: { id: string; name: string }
	/** On a phone, one screenful before the rest (useDrawn): for a page that opens at its top. */
	screenfulFirst?: boolean
	/** Reads a recipe beside the list (desktop). */
	beside?: Beside
	onPickCollections(recipe: { id: string; title: string }): void
}

/** A link from outside can name a recipe by its slug. */
export const isRead = ({ id, slug }: LibraryRecipe, reading?: string) =>
	reading !== undefined && (id === reading || slug === reading)

interface ItemProps {
	recipe: LibraryRecipe
	view: "grid" | "list"
	reading: boolean
	/** On the first screenful: its photo is there when the page is. */
	soon: boolean
	onRead?(recipeId: string): void
	className?: string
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
	protein: true,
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
export const RecipeItem = memo(
	function RecipeItem({ view, recipe, reading, soon, onRead, className }: ItemProps) {
		const picture = recipe.imageUrl && !recipe.drawn ? "photo" : "pale"
		const Shape = view === "list" ? RecipeRow : RecipeCard
		return (
			<li {...listItem(recipe.id)} data-menu-for={recipe.id} className={cn("min-w-0", className)}>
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

/** What the menu of one of these recipes says and does, worked out when it is asked for. */
export const menuOf =
	({
		recipes,
		trial,
		collection,
		onPickCollections,
	}: Pick<RecipeGridProps, "recipes" | "trial" | "collection" | "onPickCollections">): RecipeOf =>
	(id) => {
		const recipe = recipes.find((each) => each.id === id)
		if (!recipe) return undefined
		return {
			title: recipe.title,
			context: {
				recipeId: id,
				from: "library",
				archived: recipe.archived,
				trial: trial && { collectionId: trial.id, filed: trial.recipeIds.includes(id) },
				collection,
			},
			onOpen: { collections: () => onPickCollections(recipe) },
		}
	}

export function RecipeGrid(props: RecipeGridProps) {
	const { recipes: all, view, asked = "" } = props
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
		<RecipeItem
			key={recipe.id}
			reading={isRead(recipe, reading)}
			soon={index < SCREENFUL}
			{...{ view, recipe, onRead }}
		/>
	))
	const recipeOf = menuOf(props)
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
			<ListMotion layout="grid" order={keys} scope={scope}>
				<ul className={GRID} data-cards>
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
