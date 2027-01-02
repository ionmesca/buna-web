// skip_onboarding: the backend's skipped first session (native's "skip, surprise me"). It records an
// answer and a chat line, so the session gate never sends the person back, and plans nothing: they
// land on an empty Plan. Buna's careful ideas wait in Chat.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import type { skipOnboardingInput } from "../actions/inputs"
import { localDate } from "../rules"

const handler: ActionHandler<z.output<typeof skipOnboardingInput>> = {
	async run(ctx, input) {
		await ctx.backend.mutation(api.agent.onboarding.submitStructuredTurn, {
			skipped: true,
			fromDate: input.fromDate ?? localDate(new Date()),
			horizonDays: 3,
		})
		return { ok: true, summary: "Skipped for now" }
	},
}

export default handler
