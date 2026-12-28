// Social sign-in uses the existing auth seam; provider redirects keep the safe app destination.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { linkedAuth, NO_AUTH } from "../auth-link"
import type { signInSocialInput } from "../inputs"
import { safeNext } from "../rules"

const handler: ActionHandler<z.output<typeof signInSocialInput>> = {
	async run(_ctx, input) {
		const auth = linkedAuth()
		if (!auth) return NO_AUTH
		const answer = await auth.signInSocial({
			provider: input.provider,
			next: safeNext(input.next),
			...(input.chooseAccount ? { chooseAccount: true } : {}),
		})
		return answer.ok ? { ok: true, summary: "Opening sign-in" } : answer
	},
}

export default handler
