// The recipe domain's navigations: open a recipe's Read page (from a Plan row, a card, a
// receipt), open its editor, and put one on the plan through Plan's add-meal sheet. They move the person, so only a
// person's own tap, key or palette pick runs them; agent and voice results never navigate (runner rule).
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import type { editRecipeInput, openRecipeInput, planRecipeInput, writeRecipeInput } from "../inputs"
import { recipePath } from "../path"
import { recipeOnScreen } from "../screen"

export const openRecipe: ActionHandler<z.output<typeof openRecipeInput>> = {
	async run(ctx, input) {
		ctx.navigate(recipePath(input.recipeId, input))
		return { ok: true, summary: "Opened" }
	},
}

/** Opens where `open_add_meal { recipeId }` opens (Plan's action; Plan reads Recipe, so Recipe
 *  names its address rather than importing it): the sheet with the recipe chosen, asking only when.
 *  The id is the recipe's own (the sheet reads it by id), never the slug a link may carry. */
export const planRecipe: ActionHandler<z.output<typeof planRecipeInput>> = {
	async run(ctx, input) {
		const recipeId = input.recipeId ?? recipeOnScreen(ctx.screen)?.recipeId
		if (!recipeId) return { ok: false, code: "no_recipe", message: "Open a recipe first." }
		ctx.navigate(`/plan?${new URLSearchParams({ sheet: "add-meal", recipe: recipeId })}`)
		return { ok: true, summary: "Pick a day" }
	},
}

/** Opens the editor on a blank recipe. */
export const writeRecipe: ActionHandler<z.output<typeof writeRecipeInput>> = {
	async run(ctx) {
		ctx.navigate("/recipes/new")
		return { ok: true, summary: "Writing" }
	},
}

/** Opens the editor over the recipe (the Read page's ⋯ row and the import note's Edit). */
export const editRecipe: ActionHandler<z.output<typeof editRecipeInput>> = {
	async run(ctx, input) {
		const recipeId = input.recipeId ?? recipeOnScreen(ctx.screen)?.recipeId
		if (!recipeId) return { ok: false, code: "no_recipe", message: "Open a recipe first." }
		ctx.navigate(`/recipes/${encodeURIComponent(recipeId)}/edit`)
		return { ok: true, summary: "Editing" }
	},
}
