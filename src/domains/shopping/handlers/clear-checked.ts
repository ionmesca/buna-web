import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import { plural } from "../rules"
import { activeList, editListItems } from "./list"

// Clear checked, for the whole list (`clear_checked_shopping_items`) or one section
// (`clear_checked_items`): archives the lines that are checked as the backend has them now, under
// this run, so one Undo brings them all back, still checked, where they were. Clear is the tidy
// door: it files no refusal, so a line a planned meal still needs can return.
const handler: ActionHandler<{ itemIds?: string[] }> = {
	async run(ctx, input) {
		const list = await activeList(ctx)
		const scope = input.itemIds ? new Set(input.itemIds) : undefined
		const ids = (list?.items ?? [])
			.filter((item) => item.checked && (!scope || scope.has(item._id)))
			.map((item) => item._id)
		if (!list || ids.length === 0)
			return { ok: false, code: "nothing_checked", message: "Nothing is checked yet." }
		const cleared = new Set(ids)
		const raw = await ctx.backend.mutation(
			api.shoppingItems.batchUpdateItems,
			{
				listId: list.list._id as Id<"shoppingLists">,
				payload: {
					action: "archive",
					archivedReason: "checked",
					selector: { itemIds: ids as Array<Id<"shoppingItems">> },
				},
				changeRunId: ctx.operationId,
			},
			{
				optimisticUpdate: (store) =>
					editListItems(store, (item) => (cleared.has(item._id) ? null : item)),
			},
		)
		return fromWrite(raw, `Cleared ${plural(ids.length, "item", "items")}`)
	},
}

export default handler
