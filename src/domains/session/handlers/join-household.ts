// join_household: `selfHost:acceptInviteWithPassword` makes the account and joins the presented
// invite's household only (other invites to the same address stay pending), then signs in.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import { codedResultSchema } from "@/backend/schemas/session"
import { linkedAuth, NO_AUTH } from "../auth-link"
import { inviteRefusal } from "../form-rules"
import type { joinHouseholdInput } from "../inputs"

type Input = z.output<typeof joinHouseholdInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const auth = linkedAuth()
		if (!auth) return NO_AUTH
		const email = input.email.trim().toLowerCase()
		const result = codedResultSchema.parse(
			await ctx.backend.action(api.selfHost.acceptInviteWithPassword, {
				inviteToken: input.inviteToken.trim(),
				name: input.name.trim(),
				email,
				password: input.password,
				attemptId: input.attemptId,
			}),
		)
		if (!result.ok)
			return {
				ok: false,
				code: result.code,
				message: inviteRefusal(result.code, result.message).message,
			}
		const householdId = typeof result.householdId === "string" ? result.householdId : null
		const signedIn = await auth.signInEmail({ email, password: input.password })
		return {
			ok: true,
			summary: "You joined the household",
			data: { householdId, signedIn: signedIn.ok },
		}
	},
}

export default handler
