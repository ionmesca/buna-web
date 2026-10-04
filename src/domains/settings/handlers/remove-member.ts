import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { memberInput } from "../actions/inputs"
import { asUserId, editMembers } from "./members"

type Input = z.output<typeof memberInput>

const handler: ActionHandler<Input> = {
	// The household asked about, fixed in the input: never the current one at run time.
	async run(ctx, input) {
		const { householdId } = input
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
