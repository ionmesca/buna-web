import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import { pantryListSchema } from "@/backend/schemas/shopping"
import type { removePantryItemInput } from "../inputs"
import { displayName } from "../rules"
import { editPantryItems } from "./list"

type Input = z.output<typeof removePantryItemInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const pantry = pantryListSchema.safeParse(
			await ctx.backend.query(api.pantryItems.listItems, {}),
		)
		const row = pantry.success
			? pantry.data.items.find((item) => item._id === input.itemId)
			: undefined
		const raw = await ctx.backend.mutation(
			api.pantryItems.removeItem,
			{ itemId: input.itemId as Id<"pantryItems">, changeRunId: ctx.operationId },
			{
				optimisticUpdate: (store, args) =>
					editPantryItems(store, (item) => (item._id === args.itemId ? null : item)),
			},
		)
		return fromWrite(
			raw,
			row ? `Removed ${displayName(row)} from your pantry` : "Removed from your pantry",
		)
	},
}

export default handler
