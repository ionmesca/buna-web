// allow_app and deny_app: the person's answer to an app that asks to connect. The backend checks the
// request again and says where the answer goes; the page takes the person there.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import type { allowAppInput, denyAppInput } from "../inputs"

export const allow: ActionHandler<z.output<typeof allowAppInput>> = {
	async run(ctx, input) {
		const { redirectUrl } = await ctx.backend.action(api.oauthServer.createAuthorizationCode, input)
		return { ok: true, summary: "App connected", data: { redirectUrl } }
	},
}

export const deny: ActionHandler<z.output<typeof denyAppInput>> = {
	async run(ctx, input) {
		const { redirectUrl } = await ctx.backend.action(
			api.oauthServer.denyAuthorizationRequest,
			input,
		)
		return { ok: true, summary: "App not connected", data: { redirectUrl } }
	},
}
