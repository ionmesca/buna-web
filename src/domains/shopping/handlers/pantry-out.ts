import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { pantryOutInput } from "../inputs"
import { editPantryItems } from "./list"

type Input = z.output<typeof pantryOutInput>

// "Actually I'm out": the backend takes the staple off the pantry and places its line in the right
// aisle under one run (its runId is the Undo). Nothing is added locally: a line the app invented
// would carry no backend id. It leaves the pantry and the notice at once. `alreadyOut` is the outcome the
// tap asked for, never a refusal.
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(
			api.mealShoppingSync.pantryOut,
			{ pantryItemId: input.pantryItemId as Id<"pantryItems">, requestId: ctx.operationId },
			{
				optimisticUpdate: (store, args) => {
					editPantryItems(store, (item) => (item._id === args.pantryItemId ? null : item))
					const ref = api.mealShoppingSync.pantryExclusions
					for (const { args: queryArgs, value } of store.getAllQueries(ref))
						if (value)
							store.setQuery(ref, queryArgs, {
								...value,
								items: value.items.filter((row) => row.pantryItemId !== args.pantryItemId),
							})
				},
			},
		)
		const answer = raw as { success?: boolean; alreadyOut?: boolean }
		const name = input.name?.trim()
		const summary = name ? `Moved ${name} to list` : "Moved to list"
		if (answer.success === false && answer.alreadyOut === true) return { ok: true, summary }
		return fromWrite(raw, summary)
	},
}

export default handler
