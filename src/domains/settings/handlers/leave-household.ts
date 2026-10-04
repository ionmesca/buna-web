import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import { currentHouseholdId, NO_HOUSEHOLD } from "./household-id"

/**
 * Leaves the current household. The backend re-points the person's default household, so every
 * household-scoped read follows on its own; nothing here navigates.
 */
const handler: ActionHandler<Record<string, never>> = {
	async run(ctx) {
		const householdId = await currentHouseholdId(ctx)
		if (!householdId) return NO_HOUSEHOLD
		const raw = await ctx.backend.mutation(api.householdMembers.leaveHousehold, { householdId })
		return fromWrite(raw, "Left the household")
	},
}

export default handler
