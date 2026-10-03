import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id, type OptimisticUpdate } from "@/backend"
import type { toggleShoppingItemInput } from "../inputs"

type Input = z.output<typeof toggleShoppingItemInput>

const isItem = (value: unknown, id: string): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && (value as { _id?: unknown })._id === id

/** Checks the row in every live copy of the active list until the backend answers. */
const showChecked: OptimisticUpdate<{ itemId: string; checked: boolean }> = (store, args) => {
	const list = api.shoppingLists.getActiveListByHousehold
	for (const { args: queryArgs, value } of store.getAllQueries(list)) {
		if (!value) continue
		const items = value.items.map((item) =>
			isItem(item, args.itemId) ? { ...item, checked: args.checked } : item,
		)
		store.setQuery(list, queryArgs, { ...value, items })
	}
}

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(
			api.shoppingItems.toggleItem,
			{
				itemId: input.itemId as Id<"shoppingItems">,
				checked: input.checked,
				expectedVersion: input.expectedVersion,
				changeRunId: ctx.operationId,
			},
			{ optimisticUpdate: showChecked },
		)
		return fromWrite(raw, input.checked ? "Checked off" : "Back on the list")
	},
}

export default handler
