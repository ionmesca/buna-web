// sign_in_with_code: the six digits from the sign-in email. A first sign-in makes the account.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { linkedAuth, NO_AUTH } from "../auth-link"
import type { signInWithCodeInput } from "../inputs"

const handler: ActionHandler<z.output<typeof signInWithCodeInput>> = {
	async run(_ctx, input) {
		const auth = linkedAuth()
		if (!auth) return NO_AUTH
		const answer = await auth.signInWithCode({
			email: input.email.trim().toLowerCase(),
			code: input.code,
		})
		return answer.ok ? { ok: true, summary: "Signed in" } : answer
	},
}

export default handler
