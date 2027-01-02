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
	useSession,
} from "@/backend"
import {
	calendarHistorySchema,
	type PickableRecipe,
	pickableRecipeSchema,
	recipePageSchema,
	recipeSearchSchema,
	upcomingCalendarSchema,
} from "@/backend/schemas/plan"
import { recipeQuery } from "@/domains/recipe"
import { addDays, type Day, dayOf } from "@/lib/days"
import { LATE_HOUR } from "@/lib/dinner"
import { isLate } from "./asked"
import { recipeParam } from "./links"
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

/** What `read` makes of the backend's clock, read again at this local hour of every day. */
function useAtHour<T extends string | boolean>(hour: number, read: (now: number) => T): T {
	const { clock } = useBackend()
	const subscribe = useCallback(
		(notify: () => void) => {
			let cancel = () => {}
			const arm = () => {
				const now = clock.now()
				const next = new Date(now)
				next.setHours(hour, 0, 0, 0)
				if (next.getTime() <= now) next.setDate(next.getDate() + 1)
				cancel = clock.after(next.getTime() - now + 50, () => {
					notify()
					arm()
				})
			}
			arm()
			return () => cancel()
		},
		[clock, hour],
	)
	const now = () => read(clock.now())
	return useSyncExternalStore(subscribe, now, now)
}

/** The local day on the backend's clock; changes at local midnight. */
export const useToday = (): Day => useAtHour(24, dayOf)

/** Whether it is too late to ask for a dinner tonight. */
export const useLate = (): boolean => useAtHour(LATE_HOUR, isLate)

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

let lastSeen: { owner?: string; rows: PlanMeal[] } = { rows: [] }

function useOwner() {
	const session = useSession()
	return session.status === "signedIn" ? session.user.id : undefined
}

/** The meals as the Plan last showed them to this account, so one opens on what was pressed while it is
 *  read. Empty before the Plan was shown. */
export function useSeenMeals(): PlanMeal[] {
	const owner = useOwner()
	return owner !== undefined && owner === lastSeen.owner ? lastSeen.rows : []
}

export function usePlanWindow(today: Day): Loadable<PlanWindow> {
	const [horizon, setHorizon] = useState(initialHorizon)
	const [reachFailed, setReachFailed] = useState(false)
	const shown = useRef<{ rows: Rows; days: number } | null>(null)
	const result = useBackendQuery(
		useMemo(() => upcomingSpec(today, horizon.days), [today, horizon.days]),
	)

	const owner = useOwner()
	const rows = result.status === "ready" ? result.data : null
	useEffect(() => {
		if (rows) lastSeen = { owner, rows: [...rows.today, ...rows.upcoming] }
	}, [owner, rows])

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

export interface PickerRows {
	/** What a search found, or the library as it stands. */
	found: boolean
	recent: PickableRecipe[]
	library: PickableRecipe[]
}

/** The most rows a search answers with. */
const FOUND = 20

/**
 * The add-meal picker: recently cooked first, then the Library; a search when there is a query. The
 * rows on screen stay until the next answer is in, so what a finger is on its way to never moves.
 */
export function useMealPicker(query: string): Loadable<PickerRows> {
	const needle = query.trim()
	const browse = useBackendQuery(
		useMemo(
			() =>
				needle
					? "skip"
					: querySpec(api.recipes.cards, { limit: 60 }, (raw) =>
							libraryRows(recipePageSchema.parse(raw).recipes),
						),
			[needle],
		),
	)
	const search = useBackendQuery(
		useMemo(
			() =>
				needle
					? querySpec(api.recipes.search, { query: needle, limit: FOUND, lean: true }, (raw) => ({
							found: true,
							recent: [],
							library: recipeSearchSchema.parse(raw),
						}))
					: "skip",
			[needle],
		),
	)
	const answer: Loadable<PickerRows> = needle ? search : browse
	const shown = useRef<PickerRows | null>(null)
	useEffect(() => {
		if (answer.status === "ready") shown.current = answer.data
	}, [answer])
	const kept = shown.current
	if (answer.status !== "loading" || !kept) return answer
	// No longer than a search's own answer, so the typed words stay as near as they will be under it.
	const library = needle ? kept.library.slice(0, FOUND) : kept.library
	return { status: "ready", data: { ...kept, library }, reconnecting: false }
}

function libraryRows(recipes: PickableRecipe[]): PickerRows {
	const recent = recipes
		.filter((r) => r.lastMadeAt !== undefined)
		.sort((a, b) => (b.lastMadeAt ?? 0) - (a.lastMadeAt ?? 0))
		.slice(0, 4)
	const recentIds = new Set(recent.map((r) => r._id))
	return { found: false, recent, library: recipes.filter((r) => !recentIds.has(r._id)) }
}

/** Beside a meal's Cook button: its recipe is loaded before the press, so Cook comes up with the steps
 *  instead of an empty page. */
export function useReadyToCook(meal: PlanMeal | undefined) {
	const recipe = meal && recipeParam(meal)
	useBackendQuery(recipe ? recipeQuery(recipe) : "skip")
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
