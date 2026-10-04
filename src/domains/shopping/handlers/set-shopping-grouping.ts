import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { setShoppingGroupingInput } from "../inputs"
import { listIdFor } from "./list"

type Input = z.output<typeof setShoppingGroupingInput>

/** The backend's `layoutConfig.groupBy` for each grouping (it calls the aisle walk "category"). */
const WIRE = { aisle: "category", recipe: "recipe" } as const

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const listId = await listIdFor(ctx)
		const summary = input.grouping === "aisle" ? "By aisle" : "By recipe"
		// No list yet: nothing to keep the choice on; the screen's own view already changed.
		if (!listId) return { ok: true, summary }
		const groupBy = WIRE[input.grouping]
		const raw = await ctx.backend.mutation(
			api.shoppingLists.updateList,
			{ listId: listId as Id<"shoppingLists">, layoutConfig: { groupBy } },
			{
				optimisticUpdate: (store) => {
					const ref = api.shoppingLists.getActiveListByHousehold
					for (const { args, value } of store.getAllQueries(ref))
						if (value)
							store.setQuery(ref, args, {
								...value,
								list: { ...value.list, layoutConfig: { ...value.list.layoutConfig, groupBy } },
							})
				},
			},
		)
		return fromWrite(raw, summary)
	},
}

export default handler
