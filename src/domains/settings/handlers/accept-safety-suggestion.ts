import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { safetySuggestionInput } from "../actions/inputs"

type Input = z.output<typeof safetySuggestionInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(api.context.docs.resolveProposal, {
			proposalId: input.id as Id<"contextDocProposals">,
			decision: "approve",
		})
		return fromWrite(raw, "Safety rules updated")
	},
}

export default handler
