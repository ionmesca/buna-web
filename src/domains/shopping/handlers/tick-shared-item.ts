import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api, type Id } from "@/backend"
import type { tickSharedItemInput } from "../inputs"

type Input = z.output<typeof tickSharedItemInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const shared = api.shoppingLists.getByShareToken
		const answer = await ctx.backend.mutation(
			api.sharedShoppingList.tickItem,
			{ ...input, itemId: input.itemId as Id<"shoppingItems"> },
			{
				// Checked on the page at once, until the backend answers.
				optimisticUpdate: (store) => {
					const page = store.getQuery(shared, { shareToken: input.shareToken })
					if (!page) return
					const items = (page.items as Array<{ _id: string }>).map((item) =>
						item._id === input.itemId ? { ...item, checked: input.checked } : item,
					)
					store.setQuery(shared, { shareToken: input.shareToken }, { ...page, items })
				},
			},
		)
		// Unticking something bought for a meal that has since moved is up to the household.
		if (!answer.success)
			return {
				ok: false,
				code: "archived",
				message: input.checked
					? "That item is no longer on the list."
					: "Only someone at home can change this one.",
			}
		return { ok: true, summary: input.checked ? "Checked off" : "Back on the list" }
	},
}

export default handler
