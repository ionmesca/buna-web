// send_sign_in_code: Better Auth's email OTP (docs/auth/same-origin.md). The answer is the same
// whether or not the address has an account; the copy for a refusal comes from the auth seam.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { linkedAuth, NO_AUTH } from "../auth-link"
import type { sendSignInCodeInput } from "../inputs"

const handler: ActionHandler<z.output<typeof sendSignInCodeInput>> = {
	async run(_ctx, input) {
		const auth = linkedAuth()
		if (!auth) return NO_AUTH
		const answer = await auth.sendSignInCode({ email: input.email.trim().toLowerCase() })
		return answer.ok ? { ok: true, summary: "Code sent" } : answer
	},
}

export default handler
