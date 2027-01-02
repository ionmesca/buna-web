// A month of the Plan's calendar: which one is shown, and every meal in its weeks, past and to come.
import { useMemo, useState } from "react"
import { api, type Loadable, querySpec, remembered, useBackendQuery } from "@/backend"
import { upcomingCalendarSchema } from "@/backend/schemas/plan"
import type { Day } from "@/lib/days"
import { type Month, monthOf, monthWeeks } from "./month"
import { byDayThenRhythm, type PlanMeal, rowsFromSlot } from "./rows"

export interface PlanMonth {
	month: Month
	show(month: Month): void
	meals: Loadable<PlanMeal[]>
}

/** @param on the calendar is open; until then nothing is read for it. */
export function usePlanMonth(today: Day, on: boolean): PlanMonth {
	const [month, show] = useState(() => monthOf(today))
	const meals = useBackendQuery(
		useMemo(() => {
			const weeks = monthWeeks(month)
			const from = weeks[0]?.[0]
			const to = weeks.at(-1)?.at(-1)
			if (!on || !from || !to) return "skip"
			return remembered(
				querySpec(api.mealSlots.listUpcomingCalendar, { from, to }, (raw) =>
					upcomingCalendarSchema.parse(raw).slots.flatMap(rowsFromSlot).sort(byDayThenRhythm),
				),
			)
		}, [month, on]),
	)
	return { month, show, meals }
}
