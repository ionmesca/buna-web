// Buna's own recipes (self-host/catalog) as a shelf an agent looks through before it writes a recipe
// out: found by words, meal, diet and time, and without what somebody at the table can't eat.
import { type About, slugOfPhoto } from "./catalogAbout"
import type { RecipeInput } from "./recipeInput"

/** The allergens the EU names, in the catalog's words. */
export const ALLERGENS = [
	"celery",
	"crustaceans",
	"egg",
	"fish",
	"gluten",
	"lupin",
	"milk",
	"molluscs",
	"mustard",
	"nuts",
	"peanuts",
	"sesame",
	"soya",
	"sulphites",
] as const
export type Allergen = (typeof ALLERGENS)[number]
export const MEALS_OF_CATALOG = ["breakfast", "lunch", "dinner", "sides", "snacks", "desserts"]
export const DIETS = [
	"vegetarian",
	"vegan",
	"gluten-free",
	"dairy-free",
	"nut-free",
	"no pork or alcohol",
] as const
export type Diet = (typeof DIETS)[number]

export interface BunaRecipe extends About {
	slug: string
	title: string
	cuisine: string
	recipe: RecipeInput
	/** Every word of its title, cuisine, meal, diets and ingredients. */
	words: Set<string>
}

/** "noodles" finds "noodle", "curries" "curry" and "tomatoes" "tomato". */
function stem(word: string): string {
	const one = word.length > 3 ? word.replace(/(?<!s)s$/, "") : word
	return one.length > 3 ? one.replace(/i?e$|y$/, "") : one
}

/** A text's words, plain and in one form, so that two ways to write a food meet. */
export const wordsOf = (text: string): string[] =>
	text
		.toLowerCase()
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean)
		.map(stem)

/** An ingredient as the recipe writes it. */
export const lineOf = (row: RecipeInput["ingredients"][number]): string =>
	typeof row === "string" ? row : "raw" in row ? row.raw : `${row.line} ${row.name ?? ""}`

/** The recipes with what is known of them. One nothing is known of isn't offered. */
export const shelfOf = (recipes: RecipeInput[], about: Record<string, About>): BunaRecipe[] =>
	recipes.flatMap((recipe) => {
		const slug = slugOfPhoto(recipe.imageUrl)
		if (!slug || !about[slug]) return []
		const { title, cuisine = "" } = recipe
		const words = new Set(
			wordsOf(
				[
					title,
					cuisine,
					about[slug].meal,
					...about[slug].diets,
					...recipe.ingredients.map(lineOf),
				].join(" "),
			),
		)
		return [{ ...about[slug], slug, title, cuisine, recipe, words }]
	})

export interface Search {
	query?: string
	meal?: string
	cuisine?: string
	diets?: readonly string[]
	leaveOut?: readonly string[]
	maxMins?: number
}

/** How well a recipe answers the words: one in its title counts double. */
export function relevance(entry: BunaRecipe, words: string[]): number {
	const title = new Set(wordsOf(entry.title))
	return words.reduce((sum, word) => sum + (title.has(word) ? 2 : entry.words.has(word) ? 1 : 0), 0)
}

/** The first of each cuisine, then the second of each, so a first look shows the breadth. */
export function mixed(entries: BunaRecipe[]): BunaRecipe[] {
	const turns = new Map<string, number>()
	return entries
		.map((entry) => {
			const turn = turns.get(entry.cuisine) ?? 0
			turns.set(entry.cuisine, turn + 1)
			return { entry, turn }
		})
		.sort((a, b) => a.turn - b.turn)
		.map(({ entry }) => entry)
}

/** The recipes that fit, best first. "May contain" counts as containing. */
export function searchShelf(shelf: BunaRecipe[], search: Search): BunaRecipe[] {
	const { meal, diets = [], leaveOut = [], maxMins } = search
	const cuisine = search.cuisine?.trim().toLowerCase()
	const words = wordsOf(search.query ?? "")
	const found = shelf.filter(
		(entry) =>
			(!meal || entry.meal === meal) &&
			(!cuisine || entry.cuisine.toLowerCase().includes(cuisine)) &&
			diets.every((diet) => entry.diets.includes(diet)) &&
			![...entry.contains, ...entry.mayContain].some((allergen) => leaveOut.includes(allergen)) &&
			(maxMins === undefined || (entry.minutes !== undefined && entry.minutes <= maxMins)),
	)
	if (words.length === 0) return mixed(found)
	return found
		.map((entry) => ({ entry, score: relevance(entry, words) }))
		.filter(({ score }) => score > 0)
		.sort((a, b) => b.score - a.score)
		.map(({ entry }) => entry)
}

/** How an answer lists one. */
export const listed = ({ slug, title, cuisine, meal, minutes, recipe }: BunaRecipe) => ({
	slug,
	title,
	cuisine,
	meal,
	minutes,
	url: `https://heybuna.com/catalog/${slug}`,
	photo: recipe.imageUrl,
})

const FILLER = new Set(wordsOf("with and the a an of our my homemade easy quick best"))
/** What tells two dishes apart: their words, in any order. */
export const dishKey = (title: string): string =>
	[...new Set(wordsOf(title))]
		.filter((word) => !FILLER.has(word))
		.sort()
		.join(" ")
