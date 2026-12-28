// keep_habit: a like or a guess is dropped, or brought back.
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { keepHabitInput } from "../actions/inputs"

const handler: ActionHandler<z.output<typeof keepHabitInput>> = {
	async run(ctx, { key, keep }) {
		const write = keep ? api.kitchen.restore : api.kitchen.drop
		const raw = await ctx.backend.mutation(write, { key, requestId: ctx.operationId })
		return fromWrite(raw, keep ? "Kept" : "Dropped")
	},
}

export default handler
