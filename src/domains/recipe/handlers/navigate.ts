// The recipe domain's two navigations: open a recipe's Read page (from a Plan row, a card, a
// receipt) and open the add-to-plan sheet over it. They move the person, so only a person's own
// tap, key or palette pick runs them; agent and voice results never navigate (runner rule).
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import type { openRecipeInput, planRecipeInput } from "../inputs"
import { recipePath } from "../path"
import { recipeOnScreen } from "../screen"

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
