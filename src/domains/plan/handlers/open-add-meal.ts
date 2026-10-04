import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import type { openAddMealInput } from "../inputs"

type Input = z.output<typeof openAddMealInput>

/** The sheet's own keys, set anew on opening as closing clears them, and the meal's sheet, which
 *  gives way to it (one sheet at a time). */
const SHEET_KEYS = ["sheet", "date", "slot", "recipe", "meal"] as const

/**
 * Where the add-meal sheet opens. On the Plan it opens over the Plan as it is (its view, filters,
 * and the Read pane beside the list with its servings), as the Plan's own Add buttons and closing
 * the sheet keep them; from any other room it opens a fresh Plan.
 */
export function addMealAddress(input: Input, here?: { pathname: string; search: string }) {
	const search = new URLSearchParams(here?.pathname === "/plan" ? here.search : "")
	for (const key of SHEET_KEYS) search.delete(key)
	search.set("sheet", "add-meal")
	if (input.date) search.set("date", input.date)
	if (input.mealType) search.set("slot", input.mealType)
	if (input.recipeId) search.set("recipe", input.recipeId)
	return `/plan?${search}`
}

/**
 * Opens the add-meal sheet over the Plan, preset to the day and meal when given (ADR 0006). With a
 * recipe (a Read page's Add to plan) the sheet opens with it chosen and asks only when.
 */
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		ctx.navigate(addMealAddress(input, typeof window === "undefined" ? undefined : window.location))
		return { ok: true, summary: "Add a meal" }
	},
}

export default handler
