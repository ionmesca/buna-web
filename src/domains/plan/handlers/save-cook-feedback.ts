import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { saveCookFeedbackInput } from "../inputs"
import { onSlot } from "./slot-queue"

type Input = z.output<typeof saveCookFeedbackInput>

// Queued behind any write to the same meal, so feedback given right after "I made it" lands after
// the cook it depends on (the backend refuses feedback on an uncooked dish).
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const note = input.note?.trim()
		const raw = await onSlot(input.slotId, () =>
			ctx.backend.mutation(api.mealSlots.saveCookFeedback, {
				slotId: input.slotId as Id<"mealSlots">,
				sentiment: input.sentiment,
				...(note ? { note } : {}),
				dishId: input.dishId,
				changeRunId: ctx.operationId,
				requestId: ctx.operationId,
			}),
		)
		return fromWrite(raw, "Saved")
	},
}

export default handler
