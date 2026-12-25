// Which days the wide Upcoming list gives a band (DayBands), and each day's rows. Pure.
import { addDays, type Day } from "../days"
import type { PlanMeal } from "../rows"

const ALWAYS = 5 // days after today that always show, empty or not

export function byDay(rows: PlanMeal[]): Map<Day, PlanMeal[]> {
	const days = new Map<Day, PlanMeal[]>()
	for (const row of rows) days.set(row.date, [...(days.get(row.date) ?? []), row])
	return days
}

/** The days that get a band: every one of the next six (unless filtered), then those with meals. */
export function bandDays(today: Day, meals: Map<Day, PlanMeal[]>, filtered: boolean): Day[] {
	const near = filtered ? [] : Array.from({ length: ALWAYS }, (_, i) => addDays(today, i + 1))
	return [...new Set([...near, ...meals.keys()])].filter((day) => day > today).sort()
}
