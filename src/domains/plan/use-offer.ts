// What an open evening is offered, read only where the Plan asks: the household's own recipes, Buna's dishes
// while there are too few of those, and how a chosen one gets onto its evening.
import { useMemo } from "react"
import { api, querySpec, remembered, useBackendQuery } from "@/backend"
import { recipePageSchema } from "@/backend/schemas/plan"
import { useBoard } from "@/domains/onboarding"
import type { Day } from "@/lib/days"
import { ENOUGH_DISHES, type OfferedDish, offerOf, ownDinners, type Plate, sameDish } from "./offer"

/** The newest first, and enough of them to find what they cook again and again. */
const recipesSpec = remembered(
	querySpec(api.recipes.cards, { limit: 150 }, (raw) => recipePageSchema.parse(raw).recipes),
)

export interface Offer {
	dishes: OfferedDish[]
	/** What somebody can't eat, but Buna's dishes can't be searched for. */
	unchecked: string[]
	/** The action that puts this dish on that evening, and what it is given. */
	planning(dish: OfferedDish, date: Day): [name: string, input: unknown]
}

/** Buna's go onto an evening with nothing on it at all, and a skipped dinner is on it. */
const wasSkipped = ({ ahead }: Plate, day: Day) =>
	ahead.some((meal) => meal.date === day && meal.mealType === "dinner")

/** Undefined while there is nothing to show yet. Buna's come after their own as soon as they are read. What can't
 *  be read is not on offer; the last place always is. */
export function useOffer(plate: Plate, day: Day): Offer | undefined {
	const recipes = useBackendQuery(recipesSpec)
	const saved = recipes.status === "ready" ? recipes.data : undefined
	const own = useMemo(() => saved && ownDinners(saved, plate), [saved, plate])
	const known = recipes.status !== "loading"
	const few = known && (own?.length ?? 0) < ENOUGH_DISHES && !wasSkipped(plate, day)
	const board = useBoard(few)
	const bunas = few && board.status === "ready" ? board.data : undefined
	const waits = !known || (few && board.status === "loading" && !own?.length)
	return useMemo(() => {
		if (waits) return undefined
		const dishes = offerOf(own ?? [], bunas?.dishes ?? [], saved ?? [])
		return {
			dishes,
			unchecked: dishes.some((dish) => !dish.recipeId) ? (bunas?.unchecked ?? []) : [],
			planning: (dish, date) => {
				if (dish.recipeId)
					return [
						"replace_slot",
						{
							slot: { date, mealType: "dinner", recipeId: dish.recipeId },
							// Somebody else may have planned one meanwhile: theirs stays the only one.
							expectAbsent: true,
						},
					]
				// Dinners an agent brought and that are on the plan are only kept there if they are named, too.
				const kept = (bunas?.dishes ?? []).filter(
					(one) => one.plannedBy && plate.ahead.some((meal) => sameDish(meal.title, one.title)),
				)
				const dishKeys = [dish.key, ...kept.map((one) => one.key)]
				return ["choose_dinners", { dishKeys, fromDate: date }]
			},
		}
	}, [waits, own, bunas, saved, plate])
}
