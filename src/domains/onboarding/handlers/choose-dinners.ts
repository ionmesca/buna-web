// choose_dinners: the first three chosen dishes become dinner and all of them say what this household
// likes; with none chosen, Buna suggests three and learns nothing. One run, one Undo.
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import { relativeDay } from "@/lib/days"
import type { chooseDinnersInput } from "../actions/inputs"
import { localDate } from "../rules"

const handler: ActionHandler<z.output<typeof chooseDinnersInput>> = {
	async run(ctx, { dishKeys, leaveOut, oneEvening, fromDate = localDate(new Date()) }) {
		const requestId = ctx.operationId
		if (!dishKeys) {
			const raw = await ctx.backend.action(api.kitchenDinners.letAgentChoose, {
				...(leaveOut ? { leaveOut } : {}),
				fromDate,
				requestId,
			})
			return fromWrite(raw, "Dinners suggested")
		}
		const raw = await ctx.backend.action(api.kitchenDinners.choose, {
			dishKeys,
			fromDate,
			requestId,
			...(oneEvening ? { oneEvening } : {}),
		})
		const [only, ...more] = raw.planned
		// Somebody else may have taken the evening meanwhile: theirs stays the only one.
		if (oneEvening && !only)
			return { ok: false, code: "version_conflict", message: "That meal is already planned." }
		// It says where a single one went.
		const where = only && !more.length ? relativeDay(only.date, localDate(new Date())) : null
		return fromWrite(raw, where ? `Added to ${where} · Dinner` : "Dinners planned")
	},
}

export default handler
