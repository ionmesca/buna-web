import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { preparedInviteInput } from "../actions/inputs"

type Input = z.output<typeof preparedInviteInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(api.householdInvites.dismissPreparedInvite, {
			id: input.id as Id<"preparedInvites">,
		})
		return fromWrite(raw, "Invite dismissed")
	},
}

export default handler
