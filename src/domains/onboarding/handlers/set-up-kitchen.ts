// set_up_kitchen: who eats here and what they can't eat, as one write. The backend keeps it where every
// agent reads it (the people and safety notes) and sets the default servings to the headcount.
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { setUpKitchenInput } from "../actions/inputs"

const handler: ActionHandler<z.output<typeof setUpKitchenInput>> = {
	async run(ctx, { people, gone, seen }) {
		const raw = await ctx.backend.mutation(api.kitchen.setUp, {
			people,
			...(gone ? { gone } : {}),
			...(seen ? { seen } : {}),
			requestId: ctx.operationId,
		})
		return fromWrite(raw, "Saved")
	},
}

export default handler
