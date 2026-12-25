import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { swapSlotAlternativeInput } from "../inputs"
import { showOnCalendar } from "./calendar-patch"
import { onSlot } from "./slot-queue"

type Input = z.output<typeof swapSlotAlternativeInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await onSlot(input.slotId, () =>
			ctx.backend.mutation(
				api.mealSlots.swapSlotAlternative,
				{
					slotId: input.slotId as Id<"mealSlots">,
					alternativeIndex: input.alternativeIndex,
					dishId: input.dishId,
					expectedVersion: input.expectedVersion,
					changeRunId: ctx.operationId,
					requestId: ctx.operationId,
				},
				{
					optimisticUpdate: (store, args) =>
						showOnCalendar(store, args.slotId, {
							kind: "swap",
							alternativeIndex: args.alternativeIndex ?? 0,
						}),
				},
			),
		)
		return fromWrite(raw, "Updated shopping list")
	},
}

export default handler
