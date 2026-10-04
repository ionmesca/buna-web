// Collection writes. Each passes the operation id as the backend run id (Undo reverses exactly
// this run) and shows its change at once in every live copy of `collections:list`.
import type { z } from "zod"
import { type ActionContext, type ActionHandler, fromWrite } from "@/actions"
import { api, type Id, type OptimisticLocalStore } from "@/backend"
import type {
	collectionInput,
	createCollectionInput,
	fileRecipesInput,
	noInput,
	renameCollectionInput,
} from "../inputs"

type Row = Record<string, unknown> & { id?: unknown; name?: unknown }
const list = api.collections.list

/** Rewrites the collections in every live copy of the list until the write settles. */
function editCollections(store: OptimisticLocalStore, edit: (rows: Row[]) => Row[]) {
	for (const { args, value } of store.getAllQueries(list)) {
		const current = value as { ok?: unknown; collections?: unknown } | undefined
		if (current?.ok !== true || !Array.isArray(current.collections)) continue
		store.setQuery(list, args, { ...current, collections: edit(current.collections as Row[]) })
	}
}

/** The collection's name, for the acknowledgement ("Deleted Soups"); a read, never a write. */
async function nameOf(ctx: ActionContext, collectionId: string): Promise<string | undefined> {
	try {
		const raw = (await ctx.backend.query(list, {})) as { collections?: Row[] }
		const found = raw.collections?.find((row) => row.id === collectionId)
		return typeof found?.name === "string" ? found.name : undefined
	} catch {
		return undefined
	}
}

const asCollection = (id: string) => id as Id<"recipeCollections">
const asRecipes = (ids: string[]) => ids as Array<Id<"recipes">>

export const create: ActionHandler<z.output<typeof createCollectionInput>> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(api.collections.create, {
			name: input.name,
			runId: ctx.operationId,
		})
		const done = fromWrite(raw, `Created ${input.name}`)
		const id = (raw as { id?: unknown }).id
		return done.ok && typeof id === "string" ? { ...done, data: { collectionId: id } } : done
	},
}

export const rename: ActionHandler<z.output<typeof renameCollectionInput>> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(
			api.collections.rename,
			{ collectionId: asCollection(input.collectionId), name: input.name, runId: ctx.operationId },
			{
				optimisticUpdate: (store, args) =>
					editCollections(store, (rows) =>
						rows.map((row) => (row.id === args.collectionId ? { ...row, name: args.name } : row)),
					),
			},
		)
		return fromWrite(raw, `Renamed to ${input.name}`)
	},
}

export const remove: ActionHandler<z.output<typeof collectionInput>> = {
	async run(ctx, input) {
		const name = await nameOf(ctx, input.collectionId)
		const raw = await ctx.backend.mutation(
			api.collections.remove,
			{ collectionId: asCollection(input.collectionId), runId: ctx.operationId },
			{
				optimisticUpdate: (store, args) =>
					editCollections(store, (rows) => rows.filter((row) => row.id !== args.collectionId)),
			},
		)
		const trial = Boolean((raw as { replacementId?: unknown }).replacementId)
		const summary = trial
			? `${name ?? "Want to Try"} starts fresh`
			: name
				? `Deleted ${name}`
				: "Deleted the collection"
		return fromWrite(raw, summary)
	},
}

export const restore: ActionHandler<z.output<typeof collectionInput>> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(api.collections.restore, {
			collectionId: asCollection(input.collectionId),
			runId: ctx.operationId,
		})
		return fromWrite(raw, "Restored")
	},
}

/** Files or unfiles recipes, showing the membership change at once. */
function membership(mode: "file" | "unfile"): ActionHandler<z.output<typeof fileRecipesInput>> {
	return {
		async run(ctx, input) {
			const name = await nameOf(ctx, input.collectionId)
			const ref = mode === "file" ? api.collections.file : api.collections.unfile
			const raw = await ctx.backend.mutation(
				ref,
				{
					collectionId: asCollection(input.collectionId),
					recipeIds: asRecipes(input.recipeIds),
					runId: ctx.operationId,
				},
				{
					optimisticUpdate: (store, args) =>
						editCollections(store, (rows) =>
							rows.map((row) => {
								if (row.id !== args.collectionId) return row
								const before = Array.isArray(row.memberRecipeIds)
									? (row.memberRecipeIds as string[])
									: []
								const ids = args.recipeIds as string[]
								const after =
									mode === "file"
										? [...ids.filter((id) => !before.includes(id)), ...before]
										: before.filter((id) => !ids.includes(id))
								return { ...row, memberRecipeIds: after, count: after.length }
							}),
						),
				},
			)
			const where = name ?? "the collection"
			return fromWrite(raw, mode === "file" ? `Added to ${where}` : `Removed from ${where}`)
		},
	}
}

export const file = membership("file")
export const unfile = membership("unfile")

export const ensureTrial: ActionHandler<z.output<typeof noInput>> = {
	async run(ctx) {
		const raw = await ctx.backend.mutation(api.collections.ensureTrialCollection, {})
		return fromWrite(raw, "Ready")
	},
}
