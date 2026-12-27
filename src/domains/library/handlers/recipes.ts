// Archive, restore and delete-forever. Archive and restore pass the operation id as the change run
// id, so Undo reverses exactly them; both show at once in the live Library pages (which include
// archived rows for the Archived shelf). Delete forever is for archived recipes only.
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id, type OptimisticLocalStore } from "@/backend"
import type { recipeInput } from "../inputs"

type Input = z.output<typeof recipeInput>
type Row = Record<string, unknown> & { _id?: unknown }
const pages = api.recipes.cards

/** Rewrites one recipe in every live Library page until the write settles. */
function editRecipe(store: OptimisticLocalStore, id: string, edit: (row: Row) => Row | null) {
	for (const { args, value } of store.getAllQueries(pages)) {
		if (!value || !Array.isArray(value.recipes)) continue
		const recipes = (value.recipes as Row[]).flatMap((row) => {
			if (row._id !== id) return [row]
			const next = edit(row)
			return next ? [next] : []
		})
		store.setQuery(pages, args, { ...value, recipes })
	}
}

const asRecipe = (id: string) => id as Id<"recipes">

export const archive: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(
			api.recipes.remove,
			{ id: asRecipe(input.id), changeRunId: ctx.operationId },
			{
				optimisticUpdate: (store, args) =>
					editRecipe(store, args.id, (row) => ({ ...row, deletedAt: Date.now() })),
			},
		)
		return fromWrite(raw, "Archived")
	},
}

export const restore: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(
			api.recipes.restore,
			{ id: asRecipe(input.id), changeRunId: ctx.operationId },
			{
				optimisticUpdate: (store, args) =>
					editRecipe(store, args.id, ({ deletedAt: _gone, ...row }) => row),
			},
		)
		return fromWrite(raw, "Restored")
	},
}

export const destroy: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(
			api.recipes.destroy,
			{ id: asRecipe(input.id) },
			{ optimisticUpdate: (store, args) => editRecipe(store, args.id, () => null) },
		)
		return fromWrite(raw, "Deleted forever")
	},
}
