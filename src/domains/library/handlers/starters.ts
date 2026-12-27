// Buna's own recipes into a self-hosted Library: all of them, or the one a Save button at
// heybuna.com named. A recipe already here is never doubled, so both are safe to run again.
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { starterRecipes } from "@/backend"
import type { noInput, starterRecipeInput } from "../inputs"

export const addAll: ActionHandler<z.output<typeof noInput>> = {
	async run(ctx) {
		const { added } = await ctx.backend.action(starterRecipes.addAll, {})
		if (added === 0) return { ok: true, summary: "Buna's recipes are already here" }
		return { ok: true, summary: `Added ${added} ${added === 1 ? "recipe" : "recipes"}` }
	},
}

export const addOne: ActionHandler<z.output<typeof starterRecipeInput>> = {
	async run(ctx, { slug }) {
		const raw = await ctx.backend.mutation(starterRecipes.addOne, {
			slug,
			changeRunId: ctx.operationId,
		})
		const done = fromWrite(raw, "Saved to your library")
		if (!done.ok) return done
		// Nothing written means it was here already.
		const summary = done.runId ? done.summary : "Already in your library"
		return { ...done, summary, data: { recipeId: String((raw as { id?: unknown }).id) } }
	},
}
