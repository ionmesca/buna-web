import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { toggleShoppingItemInput } from "../inputs"
import { editListItems } from "./list"

type Input = z.output<typeof toggleShoppingItemInput>

/** The backend refuses a check on an archived or turned-down row without throwing. */
const REFUSED = "That item can't be changed any more."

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
			{
				// Checks the row in every live copy of the active list until the backend answers.
				optimisticUpdate: (store, args) =>
					editListItems(store, (item) =>
						item._id === args.itemId ? { ...item, checked: args.checked } : item,
					),
			},
		)
		// The backend writes this refusal's sentence for the shopper; say it, not a generic line.
		const refusal = raw as { success?: unknown; reason?: unknown; message?: unknown } | null
		if (refusal?.success === false)
			return {
				ok: false,
				code: typeof refusal.reason === "string" ? refusal.reason : "refused",
				message:
					typeof refusal.message === "string" && refusal.message.length <= 120
						? refusal.message
						: REFUSED,
			}
		return fromWrite(raw, input.checked ? "Checked off" : "Back on the list")
	},
}

export default handler
