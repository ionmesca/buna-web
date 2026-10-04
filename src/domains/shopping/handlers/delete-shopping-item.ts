import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { deleteShoppingItemInput } from "../inputs"
import { displayName } from "../rules"
import { activeList, editListItems } from "./list"

type Input = z.output<typeof deleteShoppingItemInput>

// One line, removed for good: it stays off while its meal keeps that recipe (a standing
// exception), unlike Clear, which only tidies bought items away.
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const list = await activeList(ctx)
		const listId = input.listId ?? list?.list._id
		if (!listId)
			return { ok: false, code: "not_found", message: "That item is no longer on the list." }
		const row = list?.items.find((item) => item._id === input.itemId)
		const raw = await ctx.backend.mutation(
			api.shoppingItems.deleteItem,
			{
				listId: listId as Id<"shoppingLists">,
				itemId: input.itemId as Id<"shoppingItems">,
				changeRunId: ctx.operationId,
			},
			{
				optimisticUpdate: (store, args) =>
					editListItems(store, (item) => (item._id === args.itemId ? null : item)),
			},
		)
		return fromWrite(raw, row ? `Removed ${displayName(row)}` : "Removed")
	},
}

export default handler
