// Which days Upcoming lists (DayList), and each day's rows. Pure.
import { addDays, type Day } from "@/lib/days"
import type { PlanMeal } from "../rows"

/** Today and the six days after it, as the stickers have them. */
const ALWAYS = 7

/** A meal with no day is today's. */
export function byDay(rows: PlanMeal[], today: Day): Map<Day, PlanMeal[]> {
	const days = new Map<Day, PlanMeal[]>()
	for (const row of rows) {
		const day = row.date || today
		days.set(day, [...(days.get(day) ?? []), row])
	}
	return days
}

/** Every one of the next seven days, empty or not (unless filtered), then those with meals. */
export function listedDays(today: Day, meals: Map<Day, PlanMeal[]>, filtered: boolean): Day[] {
	const near = filtered ? [] : Array.from({ length: ALWAYS }, (_, i) => addDays(today, i))
	return [...new Set([...near, ...meals.keys()])].filter((day) => day >= today).sort()
}
