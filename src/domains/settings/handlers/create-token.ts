import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, assistantAvailable } from "@/backend"
import type { createTokenInput } from "../actions/inputs"

type Input = z.output<typeof createTokenInput>

/**
 * Creates a bearer token for the household its form named (in the input, fixed when the form
 * opened: resolving "the current household" at submit would let another tab's switch hand the
 * token to a different household). The token value comes back once, in `data`, for the screen to
 * show and copy; the backend keeps only a hash and a prefix. Never logged.
 */
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const created = await ctx.backend.mutation(api.bearerAuth.createBearerToken, {
			householdId: input.householdId,
			label: input.label,
			tokenClass: input.access,
		})
		const done = fromWrite(created, assistantAvailable() ? "Token created" : "Key created")
		if (!done.ok) return done
		return {
			...done,
			data: { tokenId: created.tokenId, token: created.token, label: created.label },
		}
	},
}

export default handler
