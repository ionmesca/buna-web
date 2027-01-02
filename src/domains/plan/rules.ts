// Plan rules (pure; native Meal.swift, MealResolveSheet.swift, ThisWeekView.swift). Marks are
// relaxed: a past meal nobody marked recedes and nothing asks. The circle always opens the meal;
// the row body opens the recipe while the meal is still ahead and unresolved.
import type { IconName } from "@/design-system/icons/Icon"
import { addDays, type Day } from "@/lib/days"
import { HORIZON } from "./machine"
import type { MealStatus, MealType, PlanMeal } from "./rows"

export interface RowState {
	isPast: boolean
	isToday: boolean
	/** In the days the Plan opens with: its photo is fetched at once, also while the Plan is hidden. */
	opensPlan: boolean
	resolved: boolean
	/** Planned or suggested on a day that has passed. */
	unconfirmed: boolean
	/** Cooked, skipped, or past and unmarked: the photo greys and the title mutes. */
	recedes: boolean
	canSwap: boolean
	/** Where the row body goes: the recipe while still ahead and unresolved, else the meal sheet. */
	opensRecipe: boolean
}

export function rowState(row: PlanMeal, today: Day): RowState {
	const isPast = row.date !== "" && row.date < today
	const isToday = row.date === today || row.date === ""
	const resolved = row.status === "cooked" || row.status === "skipped"
	const unconfirmed = !resolved && isPast
	return {
		isPast,
		isToday,
		opensPlan: isToday || (!isPast && row.date <= addDays(today, HORIZON.initial)),
		resolved,
		unconfirmed,
		recedes: resolved || unconfirmed,
		canSwap: !isPast && !resolved && row.alternatives.length > 0,
		opensRecipe: !isPast && !resolved && row.recipeId !== undefined,
	}
}

export const skipTitle = (row: PlanMeal) =>
	row.dishCount > 1 ? "Skip this dish" : "Skip this meal"
export const removeTitle = (row: PlanMeal) =>
	row.dishCount > 1 ? "Remove this dish" : "Remove from plan"

export const MOVE_TITLE = "Move to another day"

export type MenuEntry =
	| {
			kind: "action"
			label: string
			icon: IconName
			action: "set_slot_status" | "remove_slot"
			input: Record<string, unknown>
			destructive?: true
	  }
	| { kind: "swap"; label: string; icon: IconName }
	| { kind: "move"; label: string; icon: IconName }
	| { kind: "view"; label: string; icon: IconName }

/** What set_slot_status is told of one meal. */
export const decide = (row: PlanMeal, action: "accept" | "skip" | "cook" | "uncook") => ({
	slotIds: [row.slotId],
	action,
	...(row.dishId ? { dishId: row.dishId } : {}),
})

/** The suggested meals that can be kept in one go, by day: nobody has decided a dish of them, and they have nothing
 *  that somebody can't eat. */
export function keepable(rows: readonly PlanMeal[]): PlanMeal[] {
	const no = new Set(
		rows.filter((row) => row.status !== "suggested" || row.clashes).map((row) => row.slotId),
	)
	const meals = new Map(rows.filter((row) => !no.has(row.slotId)).map((row) => [row.slotId, row]))
	return [...meals.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

/** The evening they are kept under in one go; none for a single one, which its own row and evening keep. */
export function keepAfter(rows: readonly PlanMeal[]): Day | undefined {
	const meals = keepable(rows)
	return meals.length > 1 ? meals.at(-1)?.date : undefined
}

/** How a cooked dish went: `null` takes an answer back. */
export const feedbackOn = (row: PlanMeal, said: "up" | "down" | null, note?: string) => ({
	slotId: row.slotId,
	sentiment: said ?? ("none" as const),
	...(note ? { note } : {}),
	...(row.dishId ? { dishId: row.dishId } : {}),
})

/** The meal's verbs, in the order the menu and the resolve sheet show them. */
export function mealMenu(row: PlanMeal, today: Day): MenuEntry[] {
	const state = rowState(row, today)
	const status = (label: string, icon: IconName, action: "accept" | "skip" | "cook") => ({
		kind: "action" as const,
		label,
		icon,
		action: "set_slot_status" as const,
		input: decide(row, action),
	})
	const entries: MenuEntry[] = []
	if (row.status === "skipped") {
		// A meal still to come cannot have been cooked; today's or a past one can.
		if (state.isPast || state.isToday) entries.push(status("Mark as cooked", "done", "cook"))
		if (!state.isPast) entries.push(status("Back to plan", "undo", "accept"))
	} else if (row.status !== "cooked" && state.isPast) {
		entries.push(status("Mark as cooked", "done", "cook"), status(skipTitle(row), "skip", "skip"))
	} else if (row.status !== "cooked") {
		if (row.status === "suggested") entries.push(status("Keep this meal", "check", "accept"))
		if (row.status === "planned" && state.isToday)
			entries.push(status("Mark as cooked", "done", "cook"))
		entries.push(status(skipTitle(row), "skip", "skip"))
		if (state.canSwap) entries.push({ kind: "swap", label: "Swap this meal", icon: "swap" })
	}
	// The backend never moves a cooked meal; every other one can go to another day.
	if (row.status !== "cooked") entries.push({ kind: "move", label: MOVE_TITLE, icon: "plan" })
	if (row.recipeId) entries.push({ kind: "view", label: "View recipe", icon: "bookOpen" })
	if (row.status !== "cooked")
		entries.push({
			kind: "action",
			label: removeTitle(row),
			icon: "delete",
			action: "remove_slot",
			input: { slotId: row.slotId, ...(row.dishId ? { dishId: row.dishId } : {}), date: row.date },
			destructive: true,
		})
	return entries
}

export interface Place {
	date: Day
	mealType: MealType
}

/** Where a meal would go: nowhere new, onto a cooked meal (refused), an empty place, or a swap. */
export type MoveChoice =
	| { kind: "same" }
	| { kind: "cooked" }
	| { kind: "move" }
	| { kind: "swap"; with: PlanMeal }

/**
 * Moving the meal in slot `slotId` from `from` to `to`, where `occupants` are the rows the plan
 * holds at `to`. A meal already there swaps places with it: a move never overwrites a meal.
 */
export function moveChoice(
	slotId: string,
	from: Place,
	to: Place,
	occupants: PlanMeal[],
): MoveChoice {
	if (from.date === to.date && from.mealType === to.mealType) return { kind: "same" }
	const there = occupants.filter(
		(r) => r.slotId !== slotId && r.date === to.date && r.mealType === to.mealType,
	)
	if (there.some((r) => r.status === "cooked")) return { kind: "cooked" }
	const first = [...there].sort((a, b) => a.dishOrder - b.dishOrder)[0]
	return first ? { kind: "swap", with: first } : { kind: "move" }
}

/** The move sheet's one button. */
export const moveButtonLabel = (choice: MoveChoice) =>
	choice.kind === "swap" ? `Swap with ${choice.with.title}` : "Move"

// Filters (native meal-inbox filters): axes Slot and Status, ids `group:value`, options derived
// from what is in view, OR within a group, AND across groups.
const SLOTS: readonly MealType[] = ["breakfast", "lunch", "dinner", "snack"]
const STATUSES: readonly MealStatus[] = ["suggested", "planned", "cooked", "skipped"]
export type FilterId = `slot:${MealType}` | `status:${MealStatus}`
const ALL_FILTERS: readonly FilterId[] = [
	...SLOTS.map((s) => `slot:${s}` as const),
	...STATUSES.map((s) => `status:${s}` as const),
]

/** The values in view, and any in `offered` (chosen already) though nothing in view has them. */
export function filterOptions(
	rows: PlanMeal[],
	offered: readonly FilterId[] = [],
): { slot: MealType[]; status: MealStatus[] } {
	return {
		slot: SLOTS.filter((s) => offered.includes(`slot:${s}`) || rows.some((r) => r.mealType === s)),
		status: STATUSES.filter(
			(s) => offered.includes(`status:${s}`) || rows.some((r) => r.status === s),
		),
	}
}

export function parseFilters(param: string | undefined): FilterId[] {
	const wanted = new Set((param ?? "").split(","))
	return ALL_FILTERS.filter((id) => wanted.has(id))
}

export function serializeFilters(ids: FilterId[]): string | undefined {
	const known = ALL_FILTERS.filter((id) => ids.includes(id))
	return known.length ? known.join(",") : undefined
}

export function applyFilters(rows: PlanMeal[], ids: FilterId[]): PlanMeal[] {
	const slots = ids.filter((id) => id.startsWith("slot:")).map((id) => id.slice(5))
	const statuses = ids.filter((id) => id.startsWith("status:")).map((id) => id.slice(7))
	return rows.filter(
		(r) =>
			(slots.length === 0 || slots.includes(r.mealType)) &&
			(statuses.length === 0 || statuses.includes(r.status)),
	)
}

export type WeekState =
	| { kind: "meals" }
	| { kind: "empty" }
	| { kind: "looseEnds"; looseEnds: PlanMeal[] }
	| { kind: "filteredEmpty" }

/** Which Week the person sees (native zero states; never a manual-meal button in any of them). */
export function weekState(input: {
	/** The window's meals, after filters. */
	rows: PlanMeal[]
	/** Recent past meals (History rows), to find the ones nobody marked. */
	recentPast: PlanMeal[]
	filtered: boolean
}): WeekState {
	if (input.rows.length > 0) return { kind: "meals" }
	if (input.filtered) return { kind: "filteredEmpty" }
	const looseEnds = input.recentPast.filter(
		(r) => r.status === "planned" || r.status === "suggested",
	)
	return looseEnds.length ? { kind: "looseEnds", looseEnds } : { kind: "empty" }
}

/** Dinner tonight, unless tonight's dinner is already spoken for: then tomorrow's. */
export function addMealDefault(
	todayRows: PlanMeal[],
	today: Day,
): { date: Day; mealType: MealType } {
	const taken = todayRows.some((r) => r.mealType === "dinner" && r.status !== "skipped")
	return { date: taken ? addDays(today, 1) : today, mealType: "dinner" }
}
