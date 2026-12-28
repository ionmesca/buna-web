// change_person: a name, a picture, the foods somebody can't eat, or a rule that no longer holds.
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { changePersonInput } from "../actions/inputs"

const handler: ActionHandler<z.output<typeof changePersonInput>> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(api.kitchen.updatePerson, {
			...input,
			requestId: ctx.operationId,
		})
		return fromWrite(raw, "Saved")
	},
}

export default handler
