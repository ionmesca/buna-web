import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id, type OptimisticUpdate } from "@/backend"
import type { addCookLogInput } from "../inputs"

type Input = z.output<typeof addCookLogInput>

/** The household line counts the cook at once, until the backend answers. */
const countIt: OptimisticUpdate<{ recipeId: string; occurredAt?: number }> = (store, args) => {
	for (const ref of [api.recipes.getById, api.recipes.getBySlug]) {
		for (const { args: queryArgs, value } of store.getAllQueries(ref)) {
			const row = value as Record<string, unknown> | null | undefined
			if (!row || row._id !== args.recipeId) continue
			const timesMade = typeof row.timesMade === "number" ? row.timesMade : 0
			store.setQuery(ref, queryArgs, {
				...row,
				timesMade: timesMade + 1,
				lastMadeAt: args.occurredAt ?? Date.now(),
			})
		}
	}
}

// One manual cook log, which bumps the recipe's made count itself: never also recipes:markMade
// (that would count the cook twice; native RecipeDetailStore.recordCook).
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(
			api.cookLogs.createManualLog,
			{
				recipeId: input.recipeId as Id<"recipes">,
				occurredAt: input.occurredAt,
				note: input.note?.trim() || undefined,
				servings: input.servings,
				idempotencyKey: ctx.operationId,
			},
			{ optimisticUpdate: countIt },
		)
		return fromWrite(raw, "Marked as cooked")
	},
}

export default handler
