import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { memberInput } from "../actions/inputs"
import { currentHouseholdId, NO_HOUSEHOLD } from "./household-id"
import { asUserId, editMembers } from "./members"

type Input = z.output<typeof memberInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const householdId = await currentHouseholdId(ctx)
		if (!householdId) return NO_HOUSEHOLD
		const raw = await ctx.backend.mutation(
			api.householdMembers.removeHouseholdMember,
			{ householdId, userId: asUserId(input.userId) },
			{
				optimisticUpdate: (store) =>
					editMembers(store, householdId, (rows) =>
						rows.filter((row) => row.userId !== input.userId),
					),
			},
		)
		return fromWrite(raw, "Member removed")
	},
}

export default handler
