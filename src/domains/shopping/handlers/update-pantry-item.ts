import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { updatePantryItemInput } from "../inputs"
import { editPantryItems } from "./list"

type Input = z.output<typeof updatePantryItemInput>

// Re-grade a pantry item: it moves between Staples and Usually have at once, and back if refused.
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(
			api.pantryItems.updateItem,
			{
				itemId: input.itemId as Id<"pantryItems">,
				patch: input.patch,
				expectedVersion: input.expectedVersion,
				changeRunId: ctx.operationId,
			},
			{
				optimisticUpdate: (store, args) =>
					editPantryItems(store, (item) =>
						item._id === args.itemId ? { ...item, confidence: input.patch.confidence } : item,
					),
			},
		)
		return fromWrite(
			raw,
			input.patch.confidence === "staple" ? "Moved to Staples" : "Moved to Usually have",
		)
	},
}

export default handler
