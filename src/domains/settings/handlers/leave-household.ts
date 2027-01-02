import type { z } from "zod"
import { type ActionHandler, type Done, fromWrite } from "@/actions"
import { api } from "@/backend"
import { membersSchema } from "@/backend/schemas/household-people"
import { currentUserSchema } from "@/backend/schemas/settings"
import type { leaveInput } from "../actions/inputs"
import { canLeaveHousehold } from "../rules"

type Input = z.output<typeof leaveInput>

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
 * Leaves the household the question was about (its id is in the input, fixed when asked, so a
 * switch in another tab cannot move it), on the screen's rule (native): a sole owner or a sole
 * member cannot, whoever asks. The backend re-points the person's default household, so every
 * household read follows on its own.
 */
const handler: ActionHandler<Input> = {
	async run(ctx, { householdId }) {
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
