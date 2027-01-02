// What the Plan's screen has at hand: the meals of every place it shows, what stands out of them, and the small
// states of the screen itself (a drawer that is open, the row that was just added).
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { useScreenContext } from "@/context"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import { type PlanWindow, usePlanHistory, usePlanWindow } from "../data"
import { evenings } from "../evenings"
import { findMeal } from "../links"
import { usePlanMonth } from "../month-data"
import type { MealType, PlanMeal } from "../rows"
import { applyFilters, type FilterId, parseFilters, weekState } from "../rules"
import { type PlanPlace, type PlanSearch, placeOf } from "../search"
import type { Opened } from "./PlanSheets"

const DESKTOP = "(min-width: 700px)"

export function useDesktop(): boolean {
	return useSyncExternalStore(
		(notify) => {
			const query = window.matchMedia(DESKTOP)
			query.addEventListener("change", notify)
			return () => query.removeEventListener("change", notify)
		},
		() => window.matchMedia(DESKTOP).matches,
		() => false,
	)
}

/** The swap drawer or the move sheet, closed when the Plan is left with it open. */
export function useOpened() {
	const opened = useState<Opened>(null)
	useClosedWhenHidden(opened[1], null)
	return opened
}

/** The add that just landed, so its row lights once where it went. */
type JustAdded = { date: string; mealType: MealType; at: number } | null

/** The newest dish of the meal that was just added lights once. */
export function useGlow() {
	const [justAdded, setJustAdded] = useState<JustAdded>(null)
	const added = useCallback(
		(target: { date: string; mealType: MealType }) => setJustAdded({ ...target, at: Date.now() }),
		[],
	)
	/** A dinner was put on this evening from the ones on offer. */
	const filled = useCallback((date: string) => added({ date, mealType: "dinner" }), [added])
	const glow = useCallback(
		(row: PlanMeal) =>
			justAdded &&
			row.date === justAdded.date &&
			row.mealType === justAdded.mealType &&
			row.dishOrder === row.dishCount - 1
				? justAdded.at
				: null,
		[justAdded],
	)
	return { glow, added, filled }
}

/** What the agent's read tools see of the Plan's view; the meals on screen come from the view
 *  that renders them (`useShownMeals`). */
function usePublishPlan(view: { place: PlanPlace; today: string; filters: FilterId[] }) {
	useScreenContext("plan", "plan", view)
}

/** A meal link beyond the loaded days widens the window until the meal is there (26 weeks at most),
 *  so `?meal=` reopens its sheet after a reload wherever the meal is. */
function useReachForMeal(param: string | undefined, rows: PlanMeal[], window: PlanWindow | null) {
	const missing = Boolean(param) && !findMeal(rows, param)
	useEffect(() => {
		if (missing && window?.canReach && !window.extending && !window.reachFailed) window.reach()
	}, [missing, window])
}

export function useScreenMeals(search: PlanSearch, today: string) {
	const place = placeOf(search)
	const filters = parseFilters(search.filter)
	const plan = usePlanWindow(today)
	const history = usePlanHistory(today)
	const month = usePlanMonth(today, place === "calendar")
	const ready = plan.status === "ready" ? plan.data : null
	const rows = useMemo(() => (ready ? [...ready.today, ...ready.upcoming] : []), [ready])
	const nights = useMemo(() => evenings(rows, today), [rows, today])
	const cooked = history.status === "ready" ? history.data : null
	const past = useMemo(() => cooked?.flatMap((day) => day.meals) ?? [], [cooked])
	/** Every meal on this screen, wherever it stands. */
	const known = [...rows, ...past, ...(month.meals.status === "ready" ? month.meals.data : [])]
	const shown = applyFilters(rows, filters)
	const state = weekState({ rows: shown, recentPast: past, filtered: filters.length > 0 })
	// A Plan with nothing in it asks for a dinner by itself: no evening stands beside or over it.
	const nothing = plan.status === "error" || (ready !== null && rows.length === 0)
	/** There is nothing to look back on. */
	const newcomer = cooked !== null && past.length === 0
	/** The Plan is only its question then: there are no places to choose from. */
	const first = place === "upcoming" && ready !== null && nothing && newcomer
	usePublishPlan({ place, today, filters })
	useReachForMeal(search.meal, known, ready)
	return {
		place,
		filters,
		plan,
		loaded: ready !== null,
		/** What they ate lately and what they think of it is known, or can't be read. */
		remembered: history.status !== "loading",
		rows,
		nights,
		past,
		newcomer,
		first,
		/** Whether there is anything to look back on is known. */
		settled: rows.length > 0 || history.status !== "loading",
		month,
		known,
		shown,
		state,
		nothing,
	}
}

export type ScreenMeals = ReturnType<typeof useScreenMeals>
