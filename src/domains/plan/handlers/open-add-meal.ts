import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import type { openAddMealInput } from "../inputs"

type Input = z.output<typeof openAddMealInput>

/**
 * Opens the add-meal sheet over the Plan, preset to the day and meal when given (ADR 0006). With a
 * recipe (a Read page's Add to plan) the sheet opens with it chosen and asks only when.
 */
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const search = new URLSearchParams({ sheet: "add-meal" })
		if (input.date) search.set("date", input.date)
		if (input.mealType) search.set("slot", input.mealType)
		if (input.recipeId) search.set("recipe", input.recipeId)
		ctx.navigate(`/plan?${search}`)
		return { ok: true, summary: "Add a meal" }
	},
}

export default handler
