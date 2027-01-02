import type { z } from "zod"
import { type ActionHandler, type Done, fromWrite } from "@/actions"
import { api } from "@/backend"
import { dayOf, relativeDay } from "@/lib/days"
import type { replaceSlotInput } from "../inputs"
import { mealTypeLabel } from "../rows"
import { addMealCall, isSkipped } from "../writes"
import { isConflict, MOVED, readDay } from "./read-day"
import { onSlot } from "./slot-queue"

type Input = z.output<typeof replaceSlotInput>

/**
 * Adds a meal (native PlanViewModel.addMeal): reads what the day and meal hold now, then either
 * claims the empty place (expectAbsent), takes that of a skipped one or appends a dish echoing the ones there. A conflict means
 * someone wrote first: read again and try once more, then say so. Never a false success.
 */
const handler: ActionHandler<Input> = {
	run: (ctx, input) => {
		const { date, mealType } = input.slot
		return onSlot(`${date}:${mealType}`, async (): Promise<Done> => {
			for (let attempt = 0; attempt < 2; attempt++) {
				const occupants = (await readDay(ctx, date)).filter((r) => r.mealType === mealType)
				if (input.expectAbsent && !isSkipped(occupants))
					return { ok: false, code: "version_conflict", message: "That meal is already planned." }
				const call = addMealCall(input.slot, occupants)
				if (call.kind === "refuse")
					return { ok: false, code: "not_addressable", message: call.message }
				// Ids in the payload are the backend's own, read a moment ago; the typed api brands them.
				const raw = await ctx.backend.mutation(api.mealSlots.replaceSlot, {
					...call.args,
					changeRunId: ctx.operationId,
					requestId: ctx.operationId,
				} as never)
				if (isConflict(raw)) {
					if (attempt === 0) continue
					return { ok: false, code: "version_conflict", message: MOVED }
				}
				if ((raw as { success?: unknown }).success === false)
					return {
						ok: false,
						code: "cooked_protected",
						message: "That meal's already cooked. Pick another day or meal.",
					}
				const when = `${relativeDay(date, dayOf(Date.now()))} · ${mealTypeLabel(mealType)}`
				const done = fromWrite(raw, `Added to ${when}`)
				return done.ok ? { ...done, runId: done.runId ?? ctx.operationId } : done
			}
			return { ok: false, code: "version_conflict", message: MOVED }
		})
	},
}

export default handler
