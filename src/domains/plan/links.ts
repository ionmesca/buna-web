// Plan's own links. The Read page's address is the Recipe domain's (recipePath: /recipes/<slug or
// id>?slot=&dish=, so its menu can decide that meal). Cook's address stays spelled out here: the Cook
// domain reads Plan, so Plan importing Cook's cookPath would be a cycle.
import { recipePath } from "@/domains/recipe"
import type { PlanMeal } from "./rows"

/** The recipe as both addresses name it. */
export const recipeParam = (row: PlanMeal) => row.recipeSlug ?? row.recipeId

export function recipeHref(row: PlanMeal): string | undefined {
	const key = recipeParam(row)
	return key ? recipePath(key, row) : undefined
}

/** Cook mode for this meal's recipe (S7's route), told which meal it cooks. */
export function cookHref(row: PlanMeal): string | undefined {
	const key = recipeParam(row)
	if (!key) return undefined
	const query = new URLSearchParams({ slot: row.slotId })
	if (row.dishId) query.set("dish", row.dishId)
	return `/recipes/${encodeURIComponent(key)}/cook?${query}`
}

/** The `meal` search param (`<slotId>[:<dishId>]`, the URL contract) for a row, and back. */
export const mealParam = (row: PlanMeal) =>
	row.dishId ? `${row.slotId}:${row.dishId}` : row.slotId

export function findMeal(rows: PlanMeal[], param: string | undefined): PlanMeal | undefined {
	if (!param) return undefined
	const [slotId, dishId] = param.split(":")
	return rows.find((r) => r.slotId === slotId && (dishId === undefined || r.dishId === dishId))
}
