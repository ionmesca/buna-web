// The Read page's reads: the recipe (by id, or by slug for heybuna.com links), its cook history and
// the pantry its "still need" count matches against. Each is a live query through the backend door.
import { api, type Id, type Loadable, querySpec, remembered, useBackendQuery } from "@/backend"
import { type Recipe, recipeSchema } from "@/backend/schemas/recipe"
import { type RecipeEditSource, recipeEditSchema } from "@/backend/schemas/recipe-edit"
import {
	type CookLogEvent,
	cookLogsSchema,
	type PantryEntry,
	pantryEntriesSchema,
} from "@/backend/schemas/recipe-household"
import { historyEntries, recipeKey } from "./rules"

export type { CookLogEvent, PantryEntry, Recipe, RecipeEditSource }

/** The query a Read page shows, for prewarming from a row before the route opens. */
export function recipeQuery(param: string) {
	const key = recipeKey(param)
	return "id" in key
		? querySpec(api.recipes.getById, { id: key.id as Id<"recipes">, includeDeleted: true }, (raw) =>
				recipeSchema.parse(raw),
			)
		: querySpec(api.recipes.getBySlug, { slug: key.slug }, (raw) => recipeSchema.parse(raw))
}

/** The recipe a route names (an id or a slug); null when this household has no such recipe. */
export function useRecipe(param: string): Loadable<Recipe | null> {
	return useBackendQuery(recipeQuery(param))
}

/** Cook opens a recipe by its id: a page opened by its slug has that read open too, so Cook starts
 *  from the recipe on screen instead of an empty page. */
export function useReadyToCook(param: string, recipe: Recipe | null | undefined) {
	useBackendQuery(recipe && recipe.id !== param ? recipeQuery(recipe.id) : "skip")
}

/** The recipe as the editor opens it: the same row, kept in the shape the update takes back. */
export function useRecipeEditSource(param: string): Loadable<RecipeEditSource | null> {
	const key = recipeKey(param)
	return useBackendQuery(
		"id" in key
			? querySpec(
					api.recipes.getById,
					{ id: key.id as Id<"recipes">, includeDeleted: true },
					(raw) => recipeEditSchema.parse(raw),
				)
			: querySpec(api.recipes.getBySlug, { slug: key.slug }, (raw) => recipeEditSchema.parse(raw)),
	)
}

/** The recipe's history rows, newest first: feedback, and Library cooks with a note or a feeling. */
export function useCookHistory(recipeId: string | undefined): Loadable<CookLogEvent[]> {
	return useBackendQuery(
		recipeId
			? querySpec(api.cookLogs.listCookLogs, { recipeId: recipeId as Id<"recipes"> }, (raw) =>
					historyEntries(cookLogsSchema.parse(raw)),
				)
			: "skip",
	)
}

/** Remembered: the bar's cart stands beside Cook, so one that came late would push it aside. */
const pantrySpec = remembered(
	querySpec(api.pantryItems.listItems, { view: "compact" }, (raw) =>
		pantryEntriesSchema.parse(raw),
	),
)

/** What the pantry holds, by name and taxonomy link. */
export function usePantryEntries(enabled = true): Loadable<PantryEntry[]> {
	return useBackendQuery(enabled ? pantrySpec : "skip")
}
