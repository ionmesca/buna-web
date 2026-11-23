// sign_in_google_one_tap: Google's ID token from One Tap, checked by Better Auth's one-tap plugin.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { linkedAuth, NO_AUTH } from "../auth-link"
import type { signInGoogleOneTapInput } from "../inputs"

const handler: ActionHandler<z.output<typeof signInGoogleOneTapInput>> = {
	async run(_ctx, input) {
		const auth = linkedAuth()
		if (!auth) return NO_AUTH
		const answer = await auth.signInWithGoogleToken({ idToken: input.idToken })
		return answer.ok ? { ok: true, summary: "Signed in" } : answer
	},
}

export default handler
