import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { memberInput } from "../actions/inputs"
import { currentHouseholdId, NO_HOUSEHOLD } from "./household-id"
import { asUserId, editMembers, memberDisplayName } from "./members"

type Input = z.output<typeof memberInput>

/** Promotes without demoting the person asking (native makeOwner: no `demoteSelf`). */
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const householdId = await currentHouseholdId(ctx)
		if (!householdId) return NO_HOUSEHOLD
		const name = await memberDisplayName(ctx, householdId, input.userId)
		const raw = await ctx.backend.mutation(
			api.householdMembers.transferOwnership,
			{ householdId, newOwnerUserId: asUserId(input.userId) },
			{
				optimisticUpdate: (store) =>
					editMembers(store, householdId, (rows) =>
						rows.map((row) => (row.userId === input.userId ? { ...row, role: "owner" } : row)),
					),
			},
		)
		return fromWrite(raw, name ? `${name} is now an owner` : "They're now an owner")
	},
}

export default handler
