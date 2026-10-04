// skip_onboarding: the backend's skipped first session (native's "skip, surprise me"). It records an
// answer and a chat line, so the session gate never sends the person back, and plans nothing: they
// land on an empty Plan. Buna's careful ideas wait in Chat.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import { firstPlanTurnSchema } from "@/backend/schemas/onboarding"
import type { skipOnboardingInput } from "../actions/inputs"
import { firstPlanWindow } from "../rules"

type Input = z.output<typeof skipOnboardingInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const window = firstPlanWindow(new Date())
		const raw = await ctx.backend.mutation(api.agent.onboarding.submitStructuredTurn, {
			skipped: true,
			fromDate: input.fromDate ?? window.fromDate,
			horizonDays: window.days,
		})
		firstPlanTurnSchema.parse(raw)
		return { ok: true, summary: "Skipped for now" }
	},
}

export default handler
