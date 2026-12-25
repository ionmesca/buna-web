import type { z } from "zod"
import type { ActionContext, ActionHandler } from "@/actions"
import { api, type Id, readWriteResult } from "@/backend"
import { recipeSchema } from "@/backend/schemas/recipe"
import { pantryEntriesSchema } from "@/backend/schemas/recipe-household"
import type { addMissingToListInput } from "../inputs"
import { missingIngredients } from "../rules"
import { recipeOnScreen } from "../screen"

type Input = z.output<typeof addMissingToListInput>

const round2 = (n: number) => Math.round(n * 100) / 100

// A line failed after others landed: take the landed ones back under their run, so the list is as
// it was and the failure stands alone (a failure has no Undo to offer). True when the list is
// back as it was (or nothing had landed).
async function rollBack(ctx: ActionContext, runId: string | undefined): Promise<boolean> {
	if (!runId) return true
	try {
		const raw = await ctx.backend.mutation(api.changeLog.undoRunPublic, { runId })
		return readWriteResult(raw).ok
	} catch {
		return false
	}
}

// Every missing ingredient onto the active list, scaled to the servings asked for (or the serves
// stepper's, when this is the recipe on screen), each pointing back at this recipe. One run id for
// the whole tap (the operation id): the backend reads a later tap from the same recipe as
// restating its amounts, so a retry never doubles the list (BUN-383). All or nothing.
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const onScreen = recipeOnScreen(ctx.screen)
		const recipeId = input.recipeId ?? onScreen?.recipeId
		if (!recipeId) return { ok: false, code: "no_recipe", message: "Open a recipe first." }
		const recipe = recipeSchema.parse(
			await ctx.backend.query(api.recipes.getById, { id: recipeId as Id<"recipes"> }),
		)
		if (!recipe)
			return { ok: false, code: "not_found", message: "That recipe is no longer in your library." }
		const pantry = pantryEntriesSchema.parse(
			await ctx.backend.query(api.pantryItems.listItems, { view: "compact" }),
		)
		const missing = missingIngredients(recipe.ingredients, pantry)
		if (missing.length === 0) return { ok: true, summary: "Nothing to add" }
		const servings =
			input.servings ?? (onScreen?.recipeId === recipe.id ? onScreen.servings : undefined)
		const ratio = (servings ?? recipe.servings) / recipe.servings
		const { listId } = await ctx.backend.mutation(api.shoppingLists.createOrGetActiveList, {})
		let runId: string | undefined
		let added = 0
		for (const ingredient of missing) {
			const amount = ingredient.amount === undefined ? undefined : round2(ingredient.amount * ratio)
			const raw = await attempt(() =>
				ctx.backend.mutation(api.shoppingItems.addItem, {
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
				}),
			)
			const result = "thrown" in raw ? raw : readWriteResult(raw.answer)
			if ("thrown" in result || !result.ok) {
				// The lines that landed stay only if they can't be taken back: then say so, with Undo,
				// and mark it partial so the page keeps the offer for the rest.
				if (!(await rollBack(ctx, runId)) && runId)
					return {
						ok: true,
						summary: `Added ${added} of ${missing.length} to shopping list`,
						data: { partial: true },
						runId,
					}
				if ("thrown" in result) throw result.thrown
				return { ok: false, code: result.code, message: result.message }
			}
			added += 1
			runId = result.runId ?? runId
		}
		const summary = `Added ${missing.length} to shopping list`
		return runId ? { ok: true, summary, runId } : { ok: true, summary }
	},
}

/** A write whose throw is caught, so the lines before it can be taken back first. */
async function attempt<T>(write: () => Promise<T>): Promise<{ answer: T } | { thrown: unknown }> {
	try {
		return { answer: await write() }
	} catch (thrown) {
		return { thrown }
	}
}

export default handler
