import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { dismissSuggestionInput } from "../actions/inputs"

type Input = z.output<typeof dismissSuggestionInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(api.context.docs.resolveProposal, {
			proposalId: input.id as Id<"contextDocProposals">,
			decision: "reject",
		})
		return fromWrite(raw, "Suggestion dismissed")
	},
}

export default handler
