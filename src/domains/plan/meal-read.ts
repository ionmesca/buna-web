// One meal, read for the Read page that opens from it (S6's ReadPage takes it as `plan`), so the page
// offers the meal's verbs in the meal's words. There is no by-id read: the calendar is read from as
// far back as History shows to the end of the horizon (every meal Plan can link from), and the meal
// is picked by slot and dish.
import { useMemo } from "react"
import { api, type Loadable, querySpec, useBackendQuery } from "@/backend"
import { upcomingCalendarSchema } from "@/backend/schemas/plan"
import type { ReadPlan } from "@/domains/recipe"
import { addDays, type Day, dayLabel, dayOf } from "@/lib/days"
import { HISTORY_DAYS } from "./data"
import { HORIZON } from "./machine"
import { byDayThenRhythm, mealTypeLabel, type PlanMeal, rowsFromSlot } from "./rows"

/** A meal by its slot, and the dish when the meal has several. */
export interface MealAddress {
	slotId: string
	dishId?: string
}

/** The days a meal's page reads around today. Cook asks for the same, so it finds them read. */
export const mealWindow = (today: Day) => ({
	from: addDays(today, -HISTORY_DAYS),
	to: addDays(today, HORIZON.max),
})

function mealWindowSpec(today: Day) {
	return querySpec(api.mealSlots.listUpcomingCalendar, mealWindow(today), (raw) =>
		upcomingCalendarSchema.parse(raw).slots.flatMap(rowsFromSlot),
	)
}

/** The meals from `back` days ago to `ahead` days on, a row per dish as Plan lists them: what a
 *  browser agent reads (src/app/webmcp-reads.ts), with the same ids and versions a click sends. */
export function mealsAround(now: number, back: number, ahead: number) {
	const today = dayOf(now)
	const days = { from: addDays(today, -back), to: addDays(today, ahead) }
	return querySpec(api.mealSlots.listUpcomingCalendar, days, (raw) => ({
		today,
		meals: upcomingCalendarSchema.parse(raw).slots.flatMap(rowsFromSlot).sort(byDayThenRhythm),
	}))
}

/** The row for an address; a link without its dish finds the meal's first dish. */
export function findMealRow(rows: PlanMeal[], { slotId, dishId }: MealAddress) {
	return rows.find((r) => r.slotId === slotId && (dishId === undefined || r.dishId === dishId))
}

/** The meal, live; `undefined` once read means it is not on the plan (any more). */
export function useMealRow(address: MealAddress, today: Day): Loadable<PlanMeal | undefined> {
	const loaded = useBackendQuery(useMemo(() => mealWindowSpec(today), [today]))
	if (loaded.status !== "ready") return loaded
	return { ...loaded, data: findMealRow(loaded.data, address) }
}

/** The meal's words where no Plan day header is above it (native Meal.contextSubtitle): always its
 *  day, and which dish it is of a meal of several, since no neighbouring row says so. */
function contextSubtitle(row: PlanMeal, today: Day): string {
	const context = `${dayLabel(row.date, today)} · ${mealTypeLabel(row.mealType)}`
	if (row.dishCount < 2) return context
	return `${context} · ${row.dishOrder + 1} of ${row.dishCount} dishes`
}

/** The meal as the Read page takes it: its state for the verbs, its words for the header. */
export function readPlanOf(row: PlanMeal, today: Day): ReadPlan {
	return {
		slotId: row.slotId,
		...(row.dishId ? { dishId: row.dishId } : {}),
		...(row.date ? { date: row.date } : {}),
		...(row.version !== undefined ? { version: row.version } : {}),
		meal: {
			status: row.status,
			when: row.date < today ? "past" : row.date === today ? "today" : "future",
			alternatives: row.alternatives.length,
			oneOfMany: row.dishCount > 1,
		},
		subtitle: contextSubtitle(row, today),
		...(row.reason ? { reason: row.reason } : {}),
	}
}
