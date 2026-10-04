import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import { plural } from "../rules"
import { activeList, editListItems } from "./list"

// Clear checked, for the whole list (`clear_checked_shopping_items`) or one section
// (`clear_checked_items`): archives the lines that are checked as the backend has them now, under
// this run, so one Undo brings them all back, still checked, where they were. Clear is the tidy
// door: it files no refusal, so a line a planned meal still needs can return. The ids come from
// this screen's last read, so the write also asks the backend for `checked: true`: a line another
// member unchecked in the meantime is needed again and stays.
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
					selector: { itemIds: ids as Array<Id<"shoppingItems">>, checked: true },
				},
				changeRunId: ctx.operationId,
			},
			{
				optimisticUpdate: (store) =>
					editListItems(store, (item) => (cleared.has(item._id) && item.checked ? null : item)),
			},
		)
		// `matched` is how many of these lines were still checked when the write landed.
		const matched = (raw as { matched?: unknown }).matched
		const count = typeof matched === "number" ? matched : ids.length
		if (count === 0)
			return { ok: false, code: "nothing_checked", message: "Nothing is checked any more." }
		return fromWrite(raw, `Cleared ${plural(count, "item", "items")}`)
	},
}

export default handler
