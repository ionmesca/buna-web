// The recipe domain's two navigations: open a recipe's Read page (from a Plan row, a card, a
// receipt) and open the add-to-plan sheet over it. They move the person, so only a person's own
// tap, key or palette pick runs them; agent and voice results never navigate (runner rule).
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import type { openRecipeInput, planRecipeInput } from "../inputs"
import { recipeOnScreen } from "../screen"

/** The Read page's address: `/recipes/<id>`, with the meal it was opened from. */
export function recipePath(recipeId: string, meal?: { slotId?: string; dishId?: string }): string {
	const search = new URLSearchParams()
	if (meal?.slotId) search.set("slot", meal.slotId)
	if (meal?.slotId && meal.dishId) search.set("dish", meal.dishId)
	const query = search.toString()
	return `/recipes/${encodeURIComponent(recipeId)}${query ? `?${query}` : ""}`
}

export const openRecipe: ActionHandler<z.output<typeof openRecipeInput>> = {
	async run(ctx, input) {
		ctx.navigate(recipePath(input.recipeId, input))
		return { ok: true, summary: "Opened" }
	},
}

export const planRecipe: ActionHandler<z.output<typeof planRecipeInput>> = {
	async run(ctx, input) {
		const recipeId = input.recipeId ?? recipeOnScreen(ctx.screen)?.recipeId
		if (!recipeId) return { ok: false, code: "no_recipe", message: "Open a recipe first." }
		ctx.navigate(`${recipePath(recipeId)}?sheet=add-to-plan`)
		return { ok: true, summary: "Pick a day" }
	},
}
