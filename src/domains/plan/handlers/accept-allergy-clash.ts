import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { acceptAllergyClashInput } from "../inputs"
import { showOnCalendar } from "./calendar-patch"
import { onSlot } from "./slot-queue"

const handler: ActionHandler<z.output<typeof acceptAllergyClashInput>> = {
	async run(ctx, { slotId, dishId, clashes, expectedVersion }) {
		const raw = await onSlot(slotId, () =>
			ctx.backend.mutation(
				api.mealSlots.acceptAllergyClash,
				{
					slotId: slotId as Id<"mealSlots">,
					...(dishId ? { dishId } : {}),
					clashes,
					expectedVersion,
					changeRunId: ctx.operationId,
				},
				{ optimisticUpdate: (store) => showOnCalendar(store, slotId, { kind: "fine", dishId }) },
			),
		)
		return fromWrite(raw, "Marked as fine")
	},
}

export default handler
