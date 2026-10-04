import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import type { deleteAccountInput } from "../actions/inputs"

type Input = z.output<typeof deleteAccountInput>

/**
 * Erases the account (`users:deleteAccount`, the backend's hand-off default for shared households).
 * The backend ends every session as its last step; the screen then signs out through the session's
 * `sign_out` action.
 */
const handler: ActionHandler<Input> = {
	async run(ctx) {
		await ctx.backend.action(api.users.deleteAccount, {})
		return { ok: true, summary: "Account deleted" }
	},
}

export default handler
