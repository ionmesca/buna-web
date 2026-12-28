// The calendar's months (pure): whole weeks from Monday, so a month's first and last week also show the
// days of the months beside it.
import { addDays, type Day, monthDay, weekdayOf } from "@/lib/days"

/** "2026-12". */
export type Month = string

export const monthOf = (day: Day): Month => day.slice(0, 7)

export function addMonths(month: Month, n: number): Month {
	const [year = 1970, number = 1] = month.split("-").map(Number)
	const at = year * 12 + (number - 1) + n
	return `${Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, "0")}`
}

/** The month's weeks, Monday first. */
export function monthWeeks(month: Month): Day[][] {
	const first = `${month}-01`
	const start = addDays(first, -((weekdayOf(first) + 6) % 7))
	const weeks: Day[][] = []
	for (let day = start; day < `${addMonths(month, 1)}-01`; day = addDays(day, 7))
		weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)))
	return weeks
}

/** "December", and "January 2027" in another year than today's. */
export function monthName(month: Month, today: Day): string {
	const name = monthDay(`${month}-01`).slice(2)
	return month.slice(0, 4) === today.slice(0, 4) ? name : `${name} ${month.slice(0, 4)}`
}
