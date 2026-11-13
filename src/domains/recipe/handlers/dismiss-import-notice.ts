// Close an import's note for good (native RecipeDetailStore.dismissImportNotice). Optimistic: the
// note leaves the open Read page at once, and a failed write brings it back (Convex rolls the
// optimistic update back) with the runner's failure line.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api, type Id, type OptimisticUpdate } from "@/backend"
import type { dismissImportNoticeInput } from "../inputs"

type Input = z.output<typeof dismissImportNoticeInput>

const closeIt: OptimisticUpdate<{ id: string }> = (store, args) => {
	for (const ref of [api.recipes.getById, api.recipes.getBySlug]) {
		for (const { args: queryArgs, value } of store.getAllQueries(ref)) {
			const row = value as Record<string, unknown> | null | undefined
			if (!row || row._id !== args.id) continue
			const notice = row.importNotice as Record<string, unknown> | undefined
			if (!notice || notice.dismissedAt !== undefined) continue
			store.setQuery(ref, queryArgs, {
				...row,
				importNotice: { ...notice, dismissedAt: Date.now() },
			})
		}
	}
}

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		await ctx.backend.mutation(
			api.recipes.dismissImportNotice,
			{ id: input.recipeId as Id<"recipes"> },
			{ optimisticUpdate: closeIt },
		)
		return { ok: true, summary: "Note closed" }
	},
}

export default handler
