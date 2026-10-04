// sign_out: ends the session on this device. Nothing is deleted; the gate then shows sign-in.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { linkedAuth, NO_AUTH } from "../auth-link"
import type { signOutInput } from "../inputs"

const handler: ActionHandler<z.output<typeof signOutInput>> = {
	async run() {
		const auth = linkedAuth()
		if (!auth) return NO_AUTH
		await auth.signOut()
		return { ok: true, summary: "Signed out" }
	},
}

export default handler
