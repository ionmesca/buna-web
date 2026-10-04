import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { addPantryItemsInput } from "../inputs"
import { plural } from "../rules"

type Input = z.output<typeof addPantryItemsInput>

// Not optimistic: the backend matches names against the pantry and may keep the row already there.
// A new item is "Usually have" unless the person says it is a staple.
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(api.pantryItems.addBatch, {
			items: input.items.map((item) => ({
				name: item.name,
				confidence: item.confidence ?? "usual",
				source: "manual" as const,
			})),
			changeRunId: ctx.operationId,
		})
		const [only] = input.items
		const summary =
			input.items.length === 1 && only
				? `Added ${only.name} to your pantry`
				: `Added ${plural(input.items.length, "item", "items")} to your pantry`
		return fromWrite(raw, summary)
	},
}

export default handler
