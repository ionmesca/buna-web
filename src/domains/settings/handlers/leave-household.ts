import { type ActionHandler, type Done, fromWrite } from "@/actions"
import { api } from "@/backend"
import { membersSchema } from "@/backend/schemas/household"
import { currentUserSchema } from "@/backend/schemas/settings"
import { canLeaveHousehold } from "../rules"
import { currentHouseholdId, NO_HOUSEHOLD } from "./household-id"

const ONLY_OWNER: Done = {
	ok: false,
	code: "sole_owner",
	message: "You're the only owner. Make someone else an owner before you leave.",
}
const ONLY_ONE: Done = {
	ok: false,
	code: "sole_member",
	message: "You're the only one in this household, so there is no one to leave it to.",
}

/**
 * Leaves the current household, on the screen's rule (native): a sole owner or a sole member cannot,
 * whoever asks (the Leave row is hidden then, but the palette and voice reach the action too). The
 * backend re-points the person's default household, so every household read follows on its own.
 */
const handler: ActionHandler<Record<string, never>> = {
	async run(ctx) {
		const householdId = await currentHouseholdId(ctx)
		if (!householdId) return NO_HOUSEHOLD
		const [rawMe, rawMembers] = await Promise.all([
			ctx.backend.query(api.users.getCurrentUser, {}),
			ctx.backend.query(api.householdMembers.listHouseholdMembers, { householdId }),
		])
		const me = currentUserSchema.parse(rawMe)
		const members = membersSchema.parse(rawMembers)
		if (!me || !canLeaveHousehold(members, me.id))
			return members.length <= 1 ? ONLY_ONE : ONLY_OWNER
		const raw = await ctx.backend.mutation(api.householdMembers.leaveHousehold, { householdId })
		return fromWrite(raw, "Left the household")
	},
}

export default handler
