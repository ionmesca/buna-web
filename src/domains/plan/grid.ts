// The desktop grid's day columns (pure; web prototype planGrid/planCol). A rolling horizon, never
// a fixed week: columns run from today to the last planned day, at least a week, and every day
// is present so an empty one can say so.
import { addDays, type Day, daysBetween, relativeDay, shortDay } from "./days"
import { byDayThenRhythm, markDishGroups, type PlanMeal } from "./rows"

export const GRID_VISIBLE_MEALS = 3
const MIN_DAYS = 7

export interface GridColumn {
	date: Day
	/** "Today", "Tomorrow" or the weekday. */
	label: string
	/** "Mon 5". */
	short: string
	meals: PlanMeal[]
	/** Meals beyond the visible three, opened in place on request. */
	hidden: PlanMeal[]
	/** Meals beyond the visible three. */
	more: number
}

export function gridColumns(rows: PlanMeal[], today: Day): GridColumn[] {
	const ahead = rows.filter((r) => r.date >= today).sort(byDayThenRhythm)
	const last = ahead.at(-1)?.date ?? today
	const count = Math.max(MIN_DAYS, daysBetween(today, last) + 1)
	return Array.from({ length: count }, (_, i) => {
		const date = addDays(today, i)
		const all = markDishGroups(ahead.filter((r) => r.date === date))
		return {
			date,
			label: relativeDay(date, today),
			short: shortDay(date),
			meals: all.slice(0, GRID_VISIBLE_MEALS),
			hidden: all.slice(GRID_VISIBLE_MEALS),
			more: Math.max(0, all.length - GRID_VISIBLE_MEALS),
		}
	})
}
