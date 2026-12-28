// sign_out: ends the session on this device. Nothing is deleted; the gate then shows sign-in.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { linkedAuth, NO_AUTH } from "../auth-link"
import type { signOutInput } from "../inputs"
import { forgetSignOut, rememberSignOut } from "../last-used"

const handler: ActionHandler<z.output<typeof signOutInput>> = {
	async run() {
		const auth = linkedAuth()
		if (!auth) return NO_AUTH
		rememberSignOut()
		const answer = await auth.signOut()
		if (answer.ok) return { ok: true, summary: "Signed out" }
		forgetSignOut()
		return answer
	},
}

export default handler
