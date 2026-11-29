// Plan reads. The upcoming window is a rolling horizon (machine.ts): it starts at 7 days, widens by
// 7 when the person reaches the end, keeps the rows on screen while a wider window loads, and rolls
// back with Retry when a wider window fails. Every query passes local days, because the backend's
// own default is UTC (native PlanDate).
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import {
	api,
	type Id,
	type Loadable,
	querySpec,
	remembered,
	useBackend,
	useBackendQuery,
} from "@/backend"
import {
	calendarHistorySchema,
	type PickableRecipe,
	pickableRecipeSchema,
	recipePageSchema,
	recipeSearchSchema,
	upcomingCalendarSchema,
} from "@/backend/schemas/plan"
import { addDays, type Day, dayOf } from "./days"
import {
	canExtend,
	initialHorizon,
	noteArrival,
	requestUserReach,
	rollBackFailedExtension,
} from "./machine"
import { type HistoryDay, historyDays, type PlanMeal, splitUpcoming } from "./rows"

/** History reaches this far back (the backend caps a history read at 45 days). */
export const HISTORY_DAYS = 45

/** The local day on the backend's clock; changes at local midnight. */
export function useToday(): Day {
	const { clock } = useBackend()
	const subscribe = useCallback(
		(notify: () => void) => {
			let cancel = () => {}
			const arm = () => {
				const now = clock.now()
				const next = new Date(now)
				next.setHours(24, 0, 0, 0)
				cancel = clock.after(next.getTime() - now + 50, () => {
					notify()
					arm()
				})
			}
			arm()
			return () => cancel()
		},
		[clock],
	)
	const read = () => dayOf(clock.now())
	return useSyncExternalStore(subscribe, read, read)
}

export function upcomingSpec(today: Day, days: number) {
	return remembered(
		querySpec(
			api.mealSlots.listUpcomingCalendar,
			{ from: today, to: addDays(today, days) },
			(raw) => splitUpcoming(upcomingCalendarSchema.parse(raw).slots, today),
		),
	)
}

export function historySpec(today: Day) {
	return remembered(
		querySpec(
			api.mealSlots.listCalendarHistory,
			{ from: addDays(today, -HISTORY_DAYS), to: addDays(today, -1) },
			(raw) => historyDays(calendarHistorySchema.parse(raw).days, today),
		),
	)
}

export interface PlanWindow {
	today: PlanMeal[]
	upcoming: PlanMeal[]
	/** The last day the window covers. */
	through: Day
	/** A wider window is on its way; the rows shown are the last good ones. */
	extending: boolean
	/** The window can still widen (it stops at 26 weeks). */
	canReach: boolean
	/** The last widening failed and rolled back; offer Retry. */
	reachFailed: boolean
	/** The person reached the end: widen by a week (queued while a window is in flight). */
	reach(): void
}

type Rows = { today: PlanMeal[]; upcoming: PlanMeal[] }

export function usePlanWindow(today: Day): Loadable<PlanWindow> {
	const [horizon, setHorizon] = useState(initialHorizon)
	const [reachFailed, setReachFailed] = useState(false)
	const shown = useRef<{ rows: Rows; days: number } | null>(null)
	const result = useBackendQuery(
		useMemo(() => upcomingSpec(today, horizon.days), [today, horizon.days]),
	)

	useEffect(() => {
		if (result.status === "ready") {
			shown.current = { rows: result.data, days: horizon.days }
			setHorizon((h) => noteArrival(h, result.data.upcoming.length).state)
		} else if (result.status === "error") {
			setHorizon((h) => {
				const rolled = rollBackFailedExtension(h)
				if (rolled.rolledBack) setReachFailed(true)
				return rolled.state
			})
		}
	}, [result, horizon.days])

	const reach = useCallback(() => {
		setReachFailed(false)
		setHorizon((h) => requestUserReach(h, shown.current?.rows.upcoming.length ?? 0).state)
	}, [])

	// Only a failed widening keeps the last rows (and offers Retry at the end); any other failure
	// is the whole Plan's, with its own Retry.
	if (result.status === "error" && (!shown.current || !horizon.extending)) return result
	const current =
		result.status === "ready" ? { rows: result.data, days: horizon.days } : shown.current
	if (!current) return { status: "loading" }
	return {
		status: "ready",
		reconnecting: result.status === "ready" ? result.reconnecting : false,
		data: {
			...current.rows,
			through: addDays(today, current.days),
			extending: result.status !== "ready" || horizon.extending,
			canReach: canExtend(horizon),
			reachFailed,
			reach,
		},
	}
}

export function usePlanHistory(today: Day): Loadable<HistoryDay[]> {
	return useBackendQuery(useMemo(() => historySpec(today), [today]))
}

/** The add-meal picker: recently cooked first, then the Library; a search when there is a query. */
export function useMealPicker(
	query: string,
): Loadable<{ recent: PickableRecipe[]; library: PickableRecipe[] }> {
	const needle = query.trim()
	const browse = useBackendQuery(
		useMemo(
			() =>
				needle
					? "skip"
					: querySpec(api.recipes.list, { lean: true, limit: 60 }, (raw) =>
							recipePageSchema.parse(raw),
						),
			[needle],
		),
	)
	const search = useBackendQuery(
		useMemo(
			() =>
				needle
					? querySpec(api.recipes.search, { query: needle, limit: 20 }, (raw) =>
							recipeSearchSchema.parse(raw),
						)
					: "skip",
			[needle],
		),
	)
	if (needle) {
		if (search.status !== "ready") return search
		return { ...search, data: { recent: [], library: search.data } }
	}
	if (browse.status !== "ready") return browse
	const cooked = browse.data.recipes
		.filter((r) => r.lastMadeAt !== undefined)
		.sort((a, b) => (b.lastMadeAt ?? 0) - (a.lastMadeAt ?? 0))
		.slice(0, 4)
	const recentIds = new Set(cooked.map((r) => r._id))
	return {
		...browse,
		data: { recent: cooked, library: browse.data.recipes.filter((r) => !recentIds.has(r._id)) },
	}
}

/** The recipe a Read page sent to the add-meal sheet; null when it is gone from the library. */
export function useChosenRecipe(recipeId: string): Loadable<PickableRecipe | null> {
	return useBackendQuery(
		useMemo(
			() =>
				querySpec(api.recipes.getById, { id: recipeId as Id<"recipes"> }, (raw) =>
					raw === null ? null : pickableRecipeSchema.parse(raw),
				),
			[recipeId],
		),
	)
}
