// plan_my_meals: accepts the kept suggestions one by one, each awaited, in order (plan 1.7a). One
// that fails stays offered and is reported by id, so the screen can say "Couldn't add this one" with
// Retry; the rest still land. The backend's accept is idempotent per suggestion (an accepted card
// answers with its earlier run), so a retry never plans a meal twice. Each accept is its own run:
// one meal carries that run as its Undo; several list every run in `data.runIds`, because undo_run
// takes one run and a single Undo must not claim to take back meals it would leave planned.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api, type Id, NotSentError, toUserFacingError } from "@/backend"
import type { planMyMealsInput } from "../actions/inputs"

type Input = z.output<typeof planMyMealsInput>

const COULD_NOT_ADD = "Couldn't add these, so try again."

const plural = (n: number) => `${n} ${n === 1 ? "meal" : "meals"}`

/** The accept refuses with `{ error: "recipe_not_found" }`-shaped data, not the usual `code`. */
function codeOf(error: unknown): { code: string; unknown: boolean } {
	const reason = toUserFacingError(error)
	if (reason.outcome === "unknown") return { code: "unknown_outcome", unknown: true }
	const data = (error as { data?: { error?: unknown } } | null)?.data
	return { code: typeof data?.error === "string" ? data.error : reason.code, unknown: false }
}

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const planned: string[] = []
		const runIds: string[] = []
		const failed: Array<{ id: string; code: string }> = []
		let lost: unknown
		for (const id of input.recommendationIds) {
			try {
				const answer = await ctx.backend.mutation(api.agent.proposals.acceptRecommendation, {
					recommendationId: id as Id<"agentRecommendations">,
				})
				planned.push(id)
				const runId = (answer as { runId?: unknown } | null)?.runId
				if (typeof runId === "string") runIds.push(runId)
			} catch (error) {
				// Cancelled before this one left: stop, and let the runner say what was sent.
				if (error instanceof NotSentError) throw error
				const { code, unknown } = codeOf(error)
				if (unknown) lost = error
				failed.push({ id, code })
			}
		}
		if (planned.length === 0) {
			// Nothing confirmed and an answer was lost: the runner reports "unknown" and retries.
			if (lost !== undefined) throw lost
			return { ok: false, code: failed[0]?.code ?? "rejected", message: COULD_NOT_ADD }
		}
		const total = input.recommendationIds.length
		const summary =
			failed.length === 0
				? `Planned ${plural(planned.length)}`
				: `Planned ${planned.length} of ${plural(total)}`
		const data = { planned, failed, runIds }
		return runIds.length === 1
			? { ok: true, summary, data, runId: runIds[0] }
			: { ok: true, summary, data }
	},
}

export default handler
