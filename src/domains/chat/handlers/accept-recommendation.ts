// accept_recommendation: puts a recommended recipe on the plan through the backend action its card
// carries (agent/proposals:acceptRecommendation). The backend records the receipt on the reply, so
// the thread shows it with the run's Undo; a second tap on an accepted card returns the same run.
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { acceptRecommendationInput } from "../actions/inputs"

type Input = z.output<typeof acceptRecommendationInput>

const COPY: Record<string, string> = {
	recommendation_not_found: "That suggestion is gone.",
	recommendation_not_acceptable: "That suggestion can't be added any more.",
	recipe_not_found: "That recipe is no longer in your Library.",
	missing_recommendation_date: "Pick a day for this one first.",
	recommendation_apply_failed: "That didn't make it onto the plan, so try again.",
}

/** The backend refuses with ConvexError({ error, message? }); read its code without importing Convex. */
function refusalOf(error: unknown): { code: string; message: string } | undefined {
	const data = (error as { data?: unknown } | null)?.data
	if (!data || typeof data !== "object") return undefined
	const { error: code, message } = data as { error?: unknown; message?: unknown }
	if (typeof code !== "string") return undefined
	const shown = typeof message === "string" && message.length <= 120 ? message : undefined
	return { code, message: shown ?? COPY[code] ?? "That suggestion can't be added right now." }
}

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		try {
			const raw = await ctx.backend.mutation(api.agent.proposals.acceptRecommendation, {
				recommendationId: input.recommendationId as Id<"agentRecommendations">,
				...(input.date ? { date: input.date } : {}),
				...(input.mealType ? { mealType: input.mealType } : {}),
			})
			return fromWrite(raw, "Added to the plan")
		} catch (error) {
			const refusal = refusalOf(error)
			if (refusal) return { ok: false, ...refusal }
			throw error
		}
	},
}

export default handler
