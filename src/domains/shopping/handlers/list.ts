// What the Shopping handlers share: the active list as the backend has it now, and optimistic
// edits that reach every live copy of the list (and of the pantry) until the backend answers.
import type { ActionContext } from "@/actions"
import { api, type Id, type OptimisticLocalStore } from "@/backend"
import { pantryListSchema } from "@/backend/schemas/pantry"
import { activeListSchema } from "@/backend/schemas/shopping"

/** The active list, read once through the run's port; null when the household has none. */
export async function activeList(ctx: ActionContext) {
	return activeListSchema.parse(
		await ctx.backend.query(api.shoppingLists.getActiveListByHousehold, {}),
	)
}

/** The list id to write to: the one given, else the active list's; undefined when there is none. */
export async function listIdFor(ctx: ActionContext, given?: string) {
	if (given) return given as Id<"shoppingLists">
	const list = await activeList(ctx)
	return list?.list._id as Id<"shoppingLists"> | undefined
}

type Item = Record<string, unknown> & { _id: string }

/** Rewrites the items of every live copy of the active list; return null to drop an item. */
export function editListItems(store: OptimisticLocalStore, edit: (item: Item) => Item | null) {
	const ref = api.shoppingLists.getActiveListByHousehold
	for (const { args, value } of store.getAllQueries(ref)) {
		if (!value) continue
		const items = (value.items as Item[]).flatMap((item) => {
			const next = edit(item)
			return next ? [next] : []
		})
		store.setQuery(ref, args, { ...value, items })
	}
}

/** Rewrites the items of every live copy of the pantry; return null to drop an item. */
export function editPantryItems(store: OptimisticLocalStore, edit: (item: Item) => Item | null) {
	const ref = api.pantryItems.listItems
	for (const { args, value } of store.getAllQueries(ref)) {
		const parsed = pantryListSchema.safeParse(value)
		if (!parsed.success) continue
		const items = (value as { items: Item[] }).items.flatMap((item) => {
			const next = edit(item)
			return next ? [next] : []
		})
		store.setQuery(ref, args, { ...(value as object), items })
	}
}
