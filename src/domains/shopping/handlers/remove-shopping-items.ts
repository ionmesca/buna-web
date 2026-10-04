import type { z } from "zod"
import { type ActionHandler, type Done, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { removeShoppingItemsInput } from "../inputs"
import { plural } from "../rules"
import { activeList, editListItems } from "./list"

type Input = z.output<typeof removeShoppingItemsInput>

// A section's Remove all: each line is removed for good (one standing exception per line), all
// under this one run, so a single Undo brings every one of them back.
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const list = await activeList(ctx)
		const present = new Set((list?.items ?? []).map((item) => item._id))
		const ids = input.itemIds.filter((id) => present.has(id))
		if (!list || ids.length === 0)
			return { ok: false, code: "not_found", message: "Those items are no longer on the list." }
		const gone = new Set(ids)
		let last: Done = { ok: true, summary: "" }
		for (const itemId of ids) {
			const raw = await ctx.backend.mutation(
				api.shoppingItems.deleteItem,
				{
					listId: list.list._id as Id<"shoppingLists">,
					itemId: itemId as Id<"shoppingItems">,
					changeRunId: ctx.operationId,
				},
				{
					optimisticUpdate: (store) =>
						editListItems(store, (item) => (gone.has(item._id) ? null : item)),
				},
			)
			last = fromWrite(raw, `Removed ${plural(ids.length, "item", "items")}`)
			if (!last.ok) return last
		}
		return last
	},
}

export default handler
