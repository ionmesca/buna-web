// add_tastes: what this household likes or doesn't, in their own words.
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { addTastesInput } from "../actions/inputs"

const handler: ActionHandler<z.output<typeof addTastesInput>> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(api.kitchen.addTastes, {
			...input,
			requestId: ctx.operationId,
		})
		return fromWrite(raw, "Saved")
	},
}

export default handler
