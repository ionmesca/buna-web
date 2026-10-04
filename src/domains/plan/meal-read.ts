// One meal, read for the Read page that opens from it (S6's ReadPage takes it as `plan`), so the page
// offers the meal's verbs in the meal's words. There is no by-id read: the calendar is read from as
// far back as History shows to the end of the horizon (every meal Plan can link from), and the meal
// is picked by slot and dish.
import { useMemo } from "react"
import { api, type Loadable, querySpec, useBackendQuery } from "@/backend"
import { upcomingCalendarSchema } from "@/backend/schemas/plan"
import type { ReadPlan } from "@/domains/recipe"
import { HISTORY_DAYS } from "./data"
import { addDays, type Day } from "./days"
import { HORIZON } from "./machine"
import { type PlanMeal, rowsFromSlot, subtitleOf } from "./rows"

/** A meal by its slot, and the dish when the meal has several. */
export interface MealAddress {
	slotId: string
	dishId?: string
}

function mealWindowSpec(today: Day) {
	return querySpec(
		api.mealSlots.listUpcomingCalendar,
		{ from: addDays(today, -HISTORY_DAYS), to: addDays(today, HORIZON.max) },
		(raw) => upcomingCalendarSchema.parse(raw).slots.flatMap(rowsFromSlot),
	)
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

/** The meal as the Read page takes it: its state for the verbs, its words for the header and the
 *  remove confirm (native Meal.removeConfirmTitle/Message: one dish of several says the rest stays). */
export function readPlanOf(row: PlanMeal, today: Day): ReadPlan {
	const oneOfMany = row.dishCount > 1
	return {
		slotId: row.slotId,
		...(row.dishId ? { dishId: row.dishId } : {}),
		...(row.date ? { date: row.date } : {}),
		meal: {
			status: row.status,
			when: row.date < today ? "past" : row.date === today ? "today" : "future",
			alternatives: row.alternatives.length,
			oneOfMany,
		},
		subtitle: subtitleOf(row, today, true),
		...(row.reason ? { reason: row.reason } : {}),
		...(oneOfMany
			? {
					removeCopy: {
						title: "Remove this dish?",
						message: `This dish leaves the meal. The rest of the ${row.mealType} stays.`,
					},
				}
			: {}),
	}
}
