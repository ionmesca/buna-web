import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { memberInput } from "../actions/inputs"
import { asUserId, editMembers, memberDisplayName } from "./members"

type Input = z.output<typeof memberInput>

/** Promotes without demoting the person asking (native makeOwner: no `demoteSelf`). */
const handler: ActionHandler<Input> = {
	// The household asked about, fixed in the input: never the current one at run time.
	async run(ctx, input) {
		const { householdId } = input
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
