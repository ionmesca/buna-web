// Plan rewrite payloads (pure; native PlanWrites + PlanViewModel). A rewrite echoes the dishes it
// keeps by id, with the version of the document it read them from, so it can never delete a dish
// another device added a second ago: the backend refuses instead. A write that cannot address
// every dish it would keep refuses here, before anything is sent.
import { type Day, relativeDay } from "@/lib/days"
import { type MealType, mealTypeLabel, type PlanMeal } from "./rows"
import type { MoveChoice, Place } from "./rules"

export const MAX_DISHES_PER_MEAL = 8

export interface MealTarget {
	date: Day
	mealType: MealType
	/** Exactly one of recipeId and title. */
	recipeId?: string
	title?: string
}

type DishEcho = { dishId?: string; recipeId?: string; title?: string }

const source = (t: { recipeId?: string; title?: string }) =>
	t.recipeId ? { recipeId: t.recipeId } : { title: t.title ?? "" }

/** Echo every row of one meal by id, or null when any cannot be addressed. */
function echo(rows: PlanMeal[]): DishEcho[] | null {
	const dishes: DishEcho[] = []
	for (const row of [...rows].sort((a, b) => a.dishOrder - b.dishOrder)) {
		if (!row.dishId) return null
		dishes.push({ dishId: row.dishId, ...source(row) })
	}
	return dishes
}

const holdsAll = (rows: PlanMeal[], missing = 0) =>
	rows.length > 0 && rows.length + missing === rows[0]?.dishCount

/** Nothing of this meal is on the table any more. */
export const isSkipped = (rows: PlanMeal[]) => rows.every((row) => row.status === "skipped")

export type AddMealCall =
	| {
			kind: "insert"
			args: {
				slot: {
					date: Day
					mealType: MealType
					status: "accepted"
					recipeId?: string
					title?: string
				}
				actor: "user"
				expectAbsent: true
			}
	  }
	| {
			kind: "append"
			args: {
				slotId: string
				expectedVersion?: number
				actor: "user"
				slot: { date: Day; mealType: MealType; status: "accepted"; dishes: DishEcho[] }
			}
	  }
	| { kind: "refuse"; message: string }

/**
 * Add a meal. `occupants` are every row the plan holds on that day and meal type. Empty: a new
 * accepted meal that refuses to overwrite one (expectAbsent). Taken: one more dish, or, where
 * all of it was skipped, this one instead.
 */
export function addMealCall(target: MealTarget, occupants: PlanMeal[]): AddMealCall {
	const { date, mealType } = target
	if (occupants.length === 0)
		return {
			kind: "insert",
			args: {
				slot: { date, mealType, status: "accepted", ...source(target) },
				actor: "user",
				expectAbsent: true,
			},
		}
	const kept = holdsAll(occupants) ? echo(isSkipped(occupants) ? [] : occupants) : null
	if (!kept) return { kind: "refuse", message: "Couldn't add to that meal. Refresh and try again." }
	if (kept.length >= MAX_DISHES_PER_MEAL)
		return { kind: "refuse", message: `That meal already has ${MAX_DISHES_PER_MEAL} dishes.` }
	const first = occupants[0]
	return {
		kind: "append",
		args: {
			slotId: first?.slotId ?? "",
			...(first?.version !== undefined ? { expectedVersion: first.version } : {}),
			actor: "user",
			slot: { date, mealType, status: "accepted", dishes: [...kept, source(target)] },
		},
	}
}

/** Remove one dish of several: rewrite the meal with the others. Null when that cannot be safe. */
export function removeDishCall(row: PlanMeal, slotRows: PlanMeal[]) {
	const siblings = slotRows.filter((r) => r.slotId === row.slotId)
	const survivors = siblings.filter((r) => r.key !== row.key)
	if (survivors.length === siblings.length || !holdsAll(survivors, 1)) return null
	const dishes = echo(survivors)
	if (!dishes) return null
	return {
		slotId: row.slotId,
		...(row.version !== undefined ? { expectedVersion: row.version } : {}),
		actor: "user" as const,
		slot: { date: row.date, mealType: row.mealType, dishes },
	}
}

export interface MoveStep {
	fromDate: Day
	fromMealType: MealType
	toDate: Day
	toMealType: MealType
}

const step = (from: Place, to: Place): MoveStep => ({
	fromDate: from.date,
	fromMealType: from.mealType,
	toDate: to.date,
	toMealType: to.mealType,
})

/** The backend's moves for one choice: a swap sends both directions in one atomic call. */
export function movesFor(from: Place, to: Place, choice: MoveChoice): MoveStep[] {
	if (choice.kind === "move") return [step(from, to)]
	if (choice.kind === "swap") return [step(from, to), step(to, from)]
	return []
}

const DAY_WORDS = new Set(["Today", "Tomorrow", "Yesterday"])

function dayWord(day: Day, today: Day) {
	const word = relativeDay(day, today)
	return DAY_WORDS.has(word) ? word.toLowerCase() : word
}

/** One end of a move, named only as much as needed: the day, the meal, or both. */
function placeName(place: Place, other: Place, today: Day) {
	const meal = mealTypeLabel(place.mealType).toLowerCase()
	if (place.mealType === other.mealType) return dayWord(place.date, today)
	if (place.date === other.date) return meal
	return `${dayWord(place.date, today)} ${meal}`
}

/** The receipt: "Moved to Wednesday", "Swapped Monday and Wednesday". */
export function moveSummary(from: Place, to: Place, kind: "move" | "swap", today: Day): string {
	const there = placeName(to, from, today)
	if (kind === "move") return `Moved to ${there}`
	return `Swapped ${placeName(from, to, today)} and ${there}`
}
