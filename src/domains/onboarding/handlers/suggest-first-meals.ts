// suggest_first_meals: the backend's deterministic first plan (agent/onboarding:submitStructuredTurn,
// free, no model call). Every Keep off pick goes in as the BIG_9 enum plus ingredient words, so a
// chip the enum lacks (Molluscs, Celery …) still keeps its dishes out. The answer is recommendation
// cards, not meals: plan_my_meals turns the kept ones into the Plan.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import { firstPlanTurnSchema } from "@/backend/schemas/onboarding"
import type { suggestFirstMealsInput } from "../actions/inputs"
import { keepOffWrites } from "../allergens"
import { firstPlanWindow } from "../rules"

type Input = z.output<typeof suggestFirstMealsInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const window = firstPlanWindow(new Date())
		const { excludeAllergens, excludeIngredients } = keepOffWrites(input.keepOff ?? [])
		const raw = await ctx.backend.mutation(api.agent.onboarding.submitStructuredTurn, {
			headcount: input.headcount,
			excludeAllergens,
			excludeIngredients,
			fromDate: input.fromDate ?? window.fromDate,
			horizonDays: input.days ?? window.days,
		})
		const turn = firstPlanTurnSchema.parse(raw)
		const cards = turn.results.map((card) => ({
			id: card.id,
			title: card.title,
			date: card.date ?? null,
			mealType: card.mealType,
			recipeId: card.recipeId ?? null,
		}))
		const count = cards.length
		return {
			ok: true,
			summary:
				count === 0 ? "No meals fit yet" : `${count} ${count === 1 ? "meal" : "meals"} to look at`,
			data: { runId: turn.runId, cards },
		}
	},
}

export default handler
