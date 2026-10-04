// The Read page's reads: the recipe (by id, or by slug for heybuna.com links), its cook history and
// the pantry its "still need" count matches against. Each is a live query through the backend door.
import { api, type Id, type Loadable, querySpec, useBackendQuery } from "@/backend"
import { type Recipe, recipeSchema } from "@/backend/schemas/recipe"
import {
	type CookLogEvent,
	cookLogsSchema,
	type PantryEntry,
	pantryEntriesSchema,
} from "@/backend/schemas/recipe-household"
import { historyEntries, recipeKey } from "./rules"

export type { CookLogEvent, PantryEntry, Recipe }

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

/** What the pantry holds, by name and taxonomy link. */
export function usePantryEntries(enabled = true): Loadable<PantryEntry[]> {
	return useBackendQuery(
		enabled
			? querySpec(api.pantryItems.listItems, { view: "compact" }, (raw) =>
					pantryEntriesSchema.parse(raw),
				)
			: "skip",
	)
}
