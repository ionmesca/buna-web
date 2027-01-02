// claim_owner: `selfHost:claimOwner` (reserve, sign up, finalize on the backend, idempotent per
// attempt id), then sign the new owner in. A claim that landed but whose sign-in failed is still a
// success: the form sends the person to sign in with the password they just chose.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import { codedResultSchema } from "@/backend/schemas/session"
import { linkedAuth, NO_AUTH } from "../auth-link"
import { claimRefusal } from "../form-rules"
import type { claimOwnerInput } from "../inputs"

type Input = z.output<typeof claimOwnerInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const auth = linkedAuth()
		if (!auth) return NO_AUTH
		const email = input.email.trim().toLowerCase()
		const result = codedResultSchema.parse(
			await ctx.backend.action(api.selfHost.claimOwner, {
				token: input.token.trim(),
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
				message: claimRefusal(result.code, result.message).message,
			}
		const signedIn = await auth.signInEmail({ email, password: input.password })
		return { ok: true, summary: "This Buna is yours", data: { signedIn: signedIn.ok } }
	},
}

export default handler
