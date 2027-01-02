import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import { createdInviteSchema } from "@/backend/schemas/household-people"
import type { preparedInviteInput } from "../actions/inputs"
import { inviteLink } from "../rules"
import { appOrigin } from "./household-id"

type Input = z.output<typeof preparedInviteInput>

/** The owner's tap: the backend makes the link now, and it is returned to share. */
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(api.householdInvites.confirmPreparedInvite, {
			id: input.id as Id<"preparedInvites">,
		})
		const done = fromWrite(raw, "Invite link created")
		if (!done.ok) return done
		const invite = createdInviteSchema.parse(raw)
		return {
			...done,
			data: { inviteUrl: inviteLink(appOrigin(), invite.token), expiresAt: invite.expiresAt },
		}
	},
}

export default handler
