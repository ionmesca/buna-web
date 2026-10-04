import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { setSlotStatusInput } from "../inputs"
import { showOnCalendar } from "./calendar-patch"
import { onSlot } from "./slot-queue"

type Input = z.output<typeof setSlotStatusInput>

/** A cook refused because the meal changed after it was read (a swap): Cook's words (S7). */
const COOK_CHANGED = "Someone changed this dish on the plan, so it wasn't marked cooked."

const SUMMARY: Record<Input["action"], string> = {
	accept: "On the plan",
	skip: "Skipped",
	cook: "Marked cooked",
	uncook: "Marked not cooked",
}

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const [only, ...more] = input.slotIds
		if (!only) return { ok: false, code: "invalid_input", message: "Name a meal to decide." }
		if (more.length > 0) {
			if (input.dishId)
				return {
					ok: false,
					code: "invalid_input",
					message: "Name a dish only when deciding one meal.",
				}
			const raw = await ctx.backend.mutation(
				api.mealSlots.batchSetSlotStatus,
				{
					slotIds: input.slotIds as Array<Id<"mealSlots">>,
					action: input.action,
					changeRunId: ctx.operationId,
					requestId: ctx.operationId,
				},
				{
					optimisticUpdate: (store, args) => {
						for (const slotId of args.slotIds)
							showOnCalendar(store, slotId, { kind: "status", action: args.action })
					},
				},
			)
			return fromWrite(raw, SUMMARY[input.action])
		}
		const raw = await onSlot(only, () =>
			ctx.backend.mutation(
				api.mealSlots.setSlotStatus,
				{
					slotId: only as Id<"mealSlots">,
					action: input.action,
					dishId: input.dishId,
					expectedVersion: input.expectedVersion,
					changeRunId: ctx.operationId,
					requestId: ctx.operationId,
				},
				{
					optimisticUpdate: (store, args) =>
						showOnCalendar(store, args.slotId, {
							kind: "status",
							action: args.action,
							dishId: args.dishId,
						}),
				},
			),
		)
		const done = fromWrite(raw, SUMMARY[input.action])
		if (!done.ok && done.code === "version_conflict" && input.action === "cook")
			return { ...done, message: COOK_CHANGED }
		return done
	},
}

export default handler
