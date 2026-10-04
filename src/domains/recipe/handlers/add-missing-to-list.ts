import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api, type Id, readWriteResult } from "@/backend"
import { recipeSchema } from "@/backend/schemas/recipe"
import { pantryEntriesSchema } from "@/backend/schemas/recipe-household"
import type { addMissingToListInput } from "../inputs"
import { missingIngredients } from "../rules"
import { recipeOnScreen } from "../screen"

type Input = z.output<typeof addMissingToListInput>

const round2 = (n: number) => Math.round(n * 100) / 100

// Every missing ingredient onto the active list, scaled to the servings asked for, each pointing
// back at this recipe. One run id for the whole tap (the operation id): the backend reads a later
// tap from the same recipe as restating its amounts, so a retry never doubles the list (BUN-383).
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const recipeId = input.recipeId ?? recipeOnScreen(ctx.screen)?.recipeId
		if (!recipeId) return { ok: false, code: "no_recipe", message: "Open a recipe first." }
		const recipe = recipeSchema.parse(
			await ctx.backend.query(api.recipes.getById, { id: recipeId as Id<"recipes"> }),
		)
		if (!recipe) return { ok: false, code: "not_found", message: "We couldn't find that recipe." }
		const pantry = pantryEntriesSchema.parse(
			await ctx.backend.query(api.pantryItems.listItems, { view: "compact" }),
		)
		const missing = missingIngredients(recipe.ingredients, pantry)
		if (missing.length === 0) return { ok: true, summary: "Nothing to add" }
		const ratio = (input.servings ?? recipe.servings) / recipe.servings
		const { listId } = await ctx.backend.mutation(api.shoppingLists.createOrGetActiveList, {})
		let runId: string | undefined
		for (const ingredient of missing) {
			const amount = ingredient.amount === undefined ? undefined : round2(ingredient.amount * ratio)
			const raw = await ctx.backend.mutation(api.shoppingItems.addItem, {
				listId,
				name: ingredient.name,
				displayName: ingredient.label,
				amount,
				unit: ingredient.unit,
				category: ingredient.category,
				imageUrl: ingredient.imageUrl,
				ingredientId: ingredient.ingredientId as Id<"ingredientTaxonomy"> | undefined,
				source: "recipe",
				intent: "user",
				changeRunId: ctx.operationId,
				recipeSources: [
					{
						recipeId: recipe.id as Id<"recipes">,
						recipeTitle: recipe.title,
						amount,
						unit: ingredient.unit,
					},
				],
			})
			const result = readWriteResult(raw)
			if (!result.ok) return { ok: false, code: result.code, message: result.message }
			runId = result.runId ?? runId
		}
		const summary = `Added ${missing.length} to shopping list`
		return runId ? { ok: true, summary, runId } : { ok: true, summary }
	},
}

export default handler
