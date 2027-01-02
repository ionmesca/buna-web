// The coming evenings (pure): today and the six days after it, each with its dinner and what is true of
// it. The day stickers and the set table read these.
import { addDays, type Day } from "@/lib/days"
import type { PlanMeal } from "./rows"

export type EveningState = "empty" | "suggested" | "planned" | "cooked"

export interface Evening {
	day: Day
	state: EveningState
	/** The dinner's main dish: one that clashes with an allergy, else its first that is still to cook, or its
	 *  first once all are cooked. */
	meal?: PlanMeal
	/** Its dinner was skipped, and nothing came in its place. */
	skipped?: true
}

const DAYS = 7

/** A skipped dinner leaves the evening empty: there is nothing on the table. */
export function evenings(rows: PlanMeal[], today: Day): Evening[] {
	return Array.from({ length: DAYS }, (_, i) => {
		const day = addDays(today, i)
		const dinner = rows.filter((row) => (row.date || today) === day && row.mealType === "dinner")
		const dishes = dinner.filter((row) => row.status !== "skipped")
		const meal =
			dishes.find((dish) => dish.clashes) ??
			dishes.find((dish) => dish.status !== "cooked") ??
			dishes[0]
		if (!meal) return { day, state: "empty", ...(dinner.length ? { skipped: true } : {}) }
		return { day, meal, state: meal.status as Exclude<EveningState, "empty"> }
	})
}
