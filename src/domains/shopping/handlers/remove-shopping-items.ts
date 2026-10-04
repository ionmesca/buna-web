import type { z } from "zod"
import { type ActionHandler, type Done, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { removeShoppingItemsInput } from "../inputs"
import { plural } from "../rules"
import { activeList, editListItems } from "./list"

type Input = z.output<typeof removeShoppingItemsInput>

// A section's Remove all: each line is removed for good (one standing exception per line), all
// under this one run, so a single Undo brings every one of them back. The backend has no atomic
// remove-many, so a line can fail after others went: the result still reports the ones that went,
// with the run id, so the toast keeps its Undo and the failed line simply stays on the list.
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const list = await activeList(ctx)
		const present = new Set((list?.items ?? []).map((item) => item._id))
		const ids = input.itemIds.filter((id) => present.has(id))
		if (!list || ids.length === 0)
			return { ok: false, code: "not_found", message: "Those items are no longer on the list." }
		const gone = new Set(ids)
		let removed = 0
		let runId: string | undefined
		for (const itemId of ids) {
			let done: Done
			try {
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
				done = fromWrite(raw, "")
			} catch (error) {
				if (removed === 0) throw error
				break
			}
			if (!done.ok) {
				if (removed === 0) return done
				break
			}
			removed += 1
			runId = done.runId ?? runId
		}
		const summary =
			removed === ids.length
				? `Removed ${plural(ids.length, "item", "items")}`
				: `Removed ${removed} of ${ids.length} items`
		return runId ? { ok: true, summary, runId } : { ok: true, summary }
	},
}

export default handler
