import type { z } from "zod"
import type { ActionHandler, Done } from "@/actions"
import { api, type Id, readWriteResult } from "@/backend"
import type { removeSlotInput } from "../inputs"
import { removeDishCall } from "../writes"
import { showOnCalendar } from "./calendar-patch"
import { isConflict, MOVED, readSlot } from "./read-day"
import { onSlot } from "./slot-queue"

type Input = z.output<typeof removeSlotInput>

const COOKED_MEAL = "That meal's already cooked, so it can't be removed."
const COOKED_DISH = "That dish is already cooked, so it can't be removed."
const UNSAFE = "Couldn't remove that dish. Refresh and try again."
const NOT_ON_PLAN: Done = {
	ok: false,
	code: "not_found",
	message: "That dish is no longer on the plan.",
}

/** One dish of several: rewrite the meal with the others, echoing them by id. */
async function removeDish(
	ctx: Parameters<ActionHandler<Input>["run"]>[0],
	input: Input,
): Promise<Done> {
	for (let attempt = 0; attempt < 2; attempt++) {
		const rows = await readSlot(ctx, input.slotId, input.date)
		const row = rows.find((r) => r.dishId === input.dishId)
		if (!row) return NOT_ON_PLAN
		const call = removeDishCall(row, rows)
		if (!call) return { ok: false, code: "not_addressable", message: UNSAFE }
		const raw = await ctx.backend.mutation(
			api.mealSlots.replaceSlot,
			{ ...call, changeRunId: ctx.operationId, requestId: ctx.operationId } as never,
			{
				optimisticUpdate: (store) =>
					showOnCalendar(store, input.slotId, { kind: "remove", dishId: input.dishId }),
			},
		)
		if (isConflict(raw)) {
			if (attempt === 0) continue
			return { ok: false, code: "version_conflict", message: MOVED }
		}
		if ((raw as { success?: unknown }).success === false)
			return { ok: false, code: "cooked_protected", message: COOKED_DISH }
		const result = readWriteResult(raw)
		if (!result.ok) return result
		return { ok: true, summary: "Dish removed", runId: result.runId ?? ctx.operationId }
	}
	return { ok: false, code: "version_conflict", message: MOVED }
}

const handler: ActionHandler<Input> = {
	run: (ctx, input) =>
		onSlot(input.slotId, async (): Promise<Done> => {
			if (input.dishId) {
				// A dish that is already gone must not take the meal's other dish with it.
				const rows = await readSlot(ctx, input.slotId, input.date)
				if (!rows.some((r) => r.dishId === input.dishId)) return NOT_ON_PLAN
				if ((rows[0]?.dishCount ?? 1) > 1) return removeDish(ctx, input)
			}
			const raw = await ctx.backend.mutation(
				api.mealSlots.deleteSlot,
				{
					slotId: input.slotId as Id<"mealSlots">,
					changeRunId: ctx.operationId,
					requestId: ctx.operationId,
				},
				{
					optimisticUpdate: (store, args) => showOnCalendar(store, args.slotId, { kind: "remove" }),
				},
			)
			if (raw.success === false)
				return { ok: false, code: "cooked_protected", message: COOKED_MEAL }
			// deleteSlot answers without a receipt; it records the change under our run id.
			return { ok: true, summary: "Removed from plan", runId: ctx.operationId }
		}),
}

export default handler
