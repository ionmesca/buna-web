import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { addShoppingItemInput } from "../inputs"

type Input = z.output<typeof addShoppingItemInput>

// Not optimistic: the backend may merge the name into a line already there, and the live list
// shows whichever it did. A household with no open list gets one first.
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const { listId } = await ctx.backend.mutation(api.shoppingLists.createOrGetActiveList, {})
		const raw = await ctx.backend.mutation(api.shoppingItems.addItem, {
			listId,
			name: input.name,
			source: "manual",
			intent: "user",
			changeRunId: ctx.operationId,
		})
		const merged = (raw as { merged?: unknown }).merged === true
		return fromWrite(raw, merged ? `${input.name} is already on the list` : `Added ${input.name}`)
	},
}

export default handler
