import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { checkShoppingItemsInput } from "../inputs"
import { activeList, editListItems } from "./list"

type Input = z.output<typeof checkShoppingItemsInput>

// A section's Mark all checked / Uncheck all, in one write. Lines already in that state are left
// alone, so nothing is counted twice.
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const list = await activeList(ctx)
		const wanted = new Set(input.itemIds)
		const changing = (list?.items ?? [])
			.filter((item) => wanted.has(item._id) && item.checked !== input.checked)
			.map((item) => item._id)
		const summary = input.checked ? "Checked off" : "Back on the list"
		if (!list || changing.length === 0) return { ok: true, summary }
		const ids = new Set(changing)
		const raw = await ctx.backend.mutation(
			api.shoppingItems.batchUpdateItems,
			{
				listId: list.list._id as Id<"shoppingLists">,
				payload: {
					action: "check",
					checked: input.checked,
					selector: { itemIds: changing as Array<Id<"shoppingItems">> },
				},
				changeRunId: ctx.operationId,
			},
			{
				optimisticUpdate: (store) =>
					editListItems(store, (item) =>
						ids.has(item._id) ? { ...item, checked: input.checked } : item,
					),
			},
		)
		return fromWrite(raw, summary)
	},
}

export default handler
