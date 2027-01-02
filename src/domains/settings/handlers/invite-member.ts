import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import { createdInviteSchema } from "@/backend/schemas/household-people"
import { inviteLink } from "../rules"
import { appOrigin, currentHouseholdId, NO_HOUSEHOLD } from "./household-id"

/** Mints a 7-day link invite (no email: the link is the invitation) and returns the link to share. */
const handler: ActionHandler<Record<string, never>> = {
	async run(ctx) {
		const householdId = await currentHouseholdId(ctx)
		if (!householdId) return NO_HOUSEHOLD
		const raw = await ctx.backend.mutation(api.householdInvites.createInvite, {
			householdId,
			role: "member",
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
