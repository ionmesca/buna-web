import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { createTokenInput } from "../actions/inputs"
import { currentHouseholdId, NO_HOUSEHOLD } from "./household-id"

type Input = z.output<typeof createTokenInput>

/**
 * Creates a bearer token for the current household. The token value comes back once, in `data`,
 * for the screen to show and copy; the backend keeps only a hash and a prefix. Never logged.
 */
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const householdId = await currentHouseholdId(ctx)
		if (!householdId) return NO_HOUSEHOLD
		const created = await ctx.backend.mutation(api.bearerAuth.createBearerToken, {
			householdId,
			label: input.label,
			tokenClass: input.access,
		})
		const done = fromWrite(created, "Token created")
		if (!done.ok) return done
		return {
			...done,
			data: { tokenId: created.tokenId, token: created.token, label: created.label },
		}
	},
}

export default handler
