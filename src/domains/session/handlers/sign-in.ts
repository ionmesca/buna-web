// sign_in: better-auth email and password (ADR 0012). The answer's copy comes from the auth seam.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { linkedAuth, NO_AUTH } from "../auth-link"
import type { signInInput } from "../inputs"

type Input = z.output<typeof signInInput>

const handler: ActionHandler<Input> = {
	async run(_ctx, input) {
		const auth = linkedAuth()
		if (!auth) return NO_AUTH
		const answer = await auth.signInEmail({
			email: input.email.trim().toLowerCase(),
			password: input.password,
		})
		return answer.ok ? { ok: true, summary: "Signed in" } : answer
	},
}

export default handler
