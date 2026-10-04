// Plan's own links. The Read page lives at /recipes/<slug or id>, told which meal it was opened
// from (?slot=&dish=) so its menu can decide that meal. Swap for the Recipe domain's recipePath
// once that lands (S6 owns the shape).
import type { PlanMeal } from "./rows"

export function recipeHref(row: PlanMeal): string | undefined {
	const key = row.recipeSlug ?? row.recipeId
	if (!key) return undefined
	const query = new URLSearchParams({ slot: row.slotId })
	if (row.dishId) query.set("dish", row.dishId)
	return `/recipes/${encodeURIComponent(key)}?${query}`
}

/** Cook mode for this meal's recipe (S7's route), told which meal it cooks. */
export function cookHref(row: PlanMeal): string | undefined {
	const key = row.recipeSlug ?? row.recipeId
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
