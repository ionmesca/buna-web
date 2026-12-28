import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { withdrawInput } from "../actions/inputs"

type Input = z.output<typeof withdrawInput>

/** The backend writes it down and emails the confirmation at once; the money follows. */
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(api.billing.withdrawals.withdraw, input)
		return fromWrite(raw, raw.email ? "Withdrawn. We emailed you the confirmation" : "Withdrawn")
	},
}

export default handler
