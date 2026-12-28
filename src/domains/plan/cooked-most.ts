// The dishes the household cooks most (pure), from the days History shows: each recipe once, by how often
// it was ever cooked, the one cooked last first among equals.
import type { HistoryDay, PlanMeal } from "./rows"

export interface CookedDish {
	meal: PlanMeal
	times: number
}

const SHOWN = 6

export function cookedMost(days: readonly HistoryDay[]): CookedDish[] {
	const dishes = new Map<string, CookedDish>()
	for (const meal of days.flatMap((day) => day.meals)) {
		if (meal.status !== "cooked" || !meal.recipeId) continue
		const known = dishes.get(meal.recipeId)
		if (known) known.times += 1
		else dishes.set(meal.recipeId, { meal, times: 1 })
	}
	return (
		[...dishes.values()]
			// The recipe's own count goes further back than these days do.
			.map(({ meal, times }) => ({ meal, times: Math.max(times, meal.timesMade ?? 0) }))
			.sort((a, b) => b.times - a.times)
			.slice(0, SHOWN)
	)
}

export const cookedTimes = (times: number) =>
	times === 1 ? "Cooked once" : `Cooked ${times} times`
