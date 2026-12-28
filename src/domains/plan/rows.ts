// Plan rows from the calendar wire (pure; native PlanDTO.swift + Meal.swift). The dish is the unit:
// a slot of several dishes is several rows. A bench (`reserve`) slot, a slot with nothing to name,
// and a dish whose recipe is gone show no row. Rows keep the backend's version and dish ids, so a
// write built from them can echo exactly what it read.

import { type Day, dayLabel, monthDay, relativeDay } from "@/lib/days"
import { formatDuration } from "@/lib/duration"
import type { AllergyClash } from "./allergies"
import { type DishPictures, picturesOf } from "./pictures"

export type MealType = "breakfast" | "lunch" | "dinner" | "snack"
export type MealStatus = "suggested" | "planned" | "cooked" | "skipped"

export interface WireRecipe extends DishPictures {
	_id?: string
	slug?: string
	title?: string
	times?: { total?: number }
	timesMade?: number
}
export interface WireDish {
	dishId: string
	recipeId?: string
	title?: string
	status?: string
	recipe?: WireRecipe
	allergyClashes?: AllergyClash[]
}
export interface WireAlternative {
	recipeId: string
	title?: string
	imageUrl?: string
	times?: { total?: number }
	reason?: string
	rank?: number
}
/** One `mealSlots` document as the calendar queries return it (null = an unreadable element). */
export interface WireSlot {
	_id: string
	_creationTime?: number
	updatedAt?: number
	date?: string
	mealType?: string
	status?: string
	role?: string
	title?: string
	contextReason?: string
	recipe?: WireRecipe
	allergyClashes?: AllergyClash[]
	alternativesResolved?: Array<WireAlternative | null>
	selectedAlternativeIndex?: number
	dishesResolved?: Array<WireDish | null>
	dishes?: Array<{ dishId?: string; feedback?: { sentiment?: string } }>
}

export interface Alternative {
	/** The position the backend swaps by (never a compacted index). */
	index: number
	recipeId: string
	title: string
	imageUrl?: string
	totalMinutes?: number
	reason?: string
}

export interface PlanMeal extends DishPictures {
	/** Row identity: the slot id, or `slotId#dishId` for one dish of several. */
	key: string
	slotId: string
	/** The dish to name in a write; absent for a legacy slot (the backend addresses it whole). */
	dishId?: string
	/** How many dishes the slot holds on the wire, including any we could not read. */
	dishCount: number
	dishOrder: number
	title: string
	recipeId?: string
	recipeSlug?: string
	mealType: MealType
	status: MealStatus
	date: Day
	reason?: string
	/** Swap options: the agent's alternatives minus the one already chosen. */
	alternatives: Alternative[]
	totalMinutes?: number
	/** The allergies it clashes with, while it is still to cook and nobody said it is fine. */
	clashes?: AllergyClash[]
	/** What the household said of it after cooking it. */
	sentiment?: "up" | "down"
	/** How often the household has cooked this recipe. */
	timesMade?: number
	/** The slot document's version (`updatedAt`, else creation time), sent back as expectedVersion. */
	version?: number
}

/** The row's name while the list moves: the same dish, also when it becomes its meal's only one. */
export const movingKey = (row: PlanMeal) => (row.dishId ? `${row.slotId}#${row.dishId}` : row.key)

export interface HistoryDay {
	date: Day
	title: string
	subtitle: string
	meals: PlanMeal[]
}

const MEAL_TYPES: readonly MealType[] = ["breakfast", "lunch", "dinner", "snack"]
const LEGACY_DISH = "legacy"

export function mealTypeOf(raw: string | undefined): MealType {
	return MEAL_TYPES.includes(raw as MealType) ? (raw as MealType) : "dinner"
}

export function statusOf(raw: string | undefined): MealStatus {
	if (raw === "proposed") return "suggested"
	if (raw === "cooked" || raw === "skipped") return raw
	return "planned"
}

const named = (value: string | undefined) => {
	const trimmed = value?.trim()
	return trimmed ? trimmed : undefined
}
const minutes = (times: { total?: number } | undefined) =>
	typeof times?.total === "number" ? Math.round(times.total) : undefined
const addressable = (dishId: string | undefined) =>
	dishId && dishId !== LEGACY_DISH ? dishId : undefined

/** What a dish shows of its recipe, on a slot of its own and among several alike. */
const ofRecipe = (recipe: WireRecipe | undefined) => ({
	...picturesOf(recipe),
	recipeSlug: recipe?.slug,
	totalMinutes: minutes(recipe?.times),
	timesMade: recipe?.timesMade,
})

/** Cooked or skipped, there is nothing left to warn of. */
function clashesOf(from: { allergyClashes?: AllergyClash[] }, status: MealStatus) {
	const ahead = status === "planned" || status === "suggested"
	return ahead && from.allergyClashes?.length ? from.allergyClashes : undefined
}

function sentimentOf(slot: WireSlot, dishId: string | undefined): "up" | "down" | undefined {
	const said = slot.dishes?.find((dish) => dish.dishId === dishId)?.feedback?.sentiment
	return said === "up" || said === "down" ? said : undefined
}

function alternativesOf(slot: WireSlot): Alternative[] {
	const indexed = (slot.alternativesResolved ?? []).flatMap((alt, index) => {
		const title = named(alt?.title)
		if (!alt?.recipeId || !title || index === slot.selectedAlternativeIndex) return []
		const option: Alternative = {
			index,
			recipeId: alt.recipeId,
			title,
			imageUrl: alt.imageUrl,
			totalMinutes: minutes(alt.times),
			reason: named(alt.reason),
		}
		return [{ option, rank: alt.rank ?? Number.POSITIVE_INFINITY }]
	})
	return indexed
		.sort((a, b) => a.rank - b.rank || a.option.index - b.option.index)
		.map((a) => a.option)
}

export function rowsFromSlot(slot: WireSlot): PlanMeal[] {
	if (slot.role === "reserve") return []
	const base = {
		slotId: slot._id,
		mealType: mealTypeOf(slot.mealType),
		date: slot.date ?? "",
		reason: named(slot.contextReason),
		version: slot.updatedAt ?? slot._creationTime,
	}
	const dishes = slot.dishesResolved ?? []
	if (dishes.length <= 1) {
		const title = named(slot.recipe?.title) ?? named(slot.title)
		if (!title) return []
		const stored = slot.dishes ?? []
		const status = statusOf(slot.status)
		return [
			{
				...base,
				key: slot._id,
				dishId: stored.length === 1 ? addressable(stored[0]?.dishId) : undefined,
				dishCount: 1,
				dishOrder: 0,
				title,
				...ofRecipe(slot.recipe),
				recipeId: slot.recipe?._id,
				status,
				clashes: clashesOf(slot, status),
				alternatives: alternativesOf(slot),
				sentiment: sentimentOf(slot, stored[0]?.dishId),
			},
		]
	}
	return dishes.flatMap((dish, index) => {
		const title = named(dish?.recipe?.title) ?? named(dish?.title)
		if (!dish || !title) return []
		const status = statusOf(dish.status ?? slot.status)
		return [
			{
				...base,
				key: `${slot._id}#${dish.dishId}`,
				dishId: addressable(dish.dishId),
				dishCount: dishes.length,
				dishOrder: index,
				title,
				...ofRecipe(dish.recipe),
				recipeId: dish.recipe?._id ?? dish.recipeId,
				status,
				clashes: clashesOf(dish, status),
				// The backend refuses alternatives on a slot of several dishes.
				alternatives: [],
				sentiment: sentimentOf(slot, dish.dishId),
			},
		]
	})
}

/** Breakfast to snack; two meals of one type on a day stay whole (by slot), each in dish order. */
const rhythm = (a: PlanMeal, b: PlanMeal) =>
	MEAL_TYPES.indexOf(a.mealType) - MEAL_TYPES.indexOf(b.mealType) ||
	(a.slotId === b.slotId ? 0 : a.slotId < b.slotId ? -1 : 1) ||
	a.dishOrder - b.dishOrder
export const byDayThenRhythm = (a: PlanMeal, b: PlanMeal) =>
	a.date.localeCompare(b.date) || rhythm(a, b)

/** The forward window as Today (today and anything undated) and Upcoming (later days). */
export function splitUpcoming(
	slots: WireSlot[],
	today: Day,
): { today: PlanMeal[]; upcoming: PlanMeal[] } {
	const rows = slots.flatMap(rowsFromSlot)
	return {
		today: rows.filter((r) => !(r.date > today)).sort(rhythm),
		upcoming: rows.filter((r) => r.date > today).sort(byDayThenRhythm),
	}
}

/** Past days only (today's cooked meals already show above), newest first. */
export function historyDays(
	days: Array<{ date: Day; slots: WireSlot[] }>,
	today: Day,
): HistoryDay[] {
	return days
		.filter((day) => day.date < today)
		.sort((a, b) => b.date.localeCompare(a.date))
		.flatMap((day) => {
			const meals = day.slots.flatMap(rowsFromSlot).sort(rhythm)
			if (meals.length === 0) return []
			return [
				{
					date: day.date,
					title: relativeDay(day.date, today),
					subtitle: monthDay(day.date),
					meals,
				},
			]
		})
}

export const mealTypeLabel = (type: MealType) => type[0]?.toUpperCase() + type.slice(1)

/** "[Day ·] Dinner". The day shows for days ahead, and for a past meal shown outside its day's own
 *  heading (the loose ends). */
export function subtitleOf(row: PlanMeal, today: Day, withDay = row.date > today): string {
	if (!withDay || row.date === today) return mealTypeLabel(row.mealType)
	return `${dayLabel(row.date, today)} · ${mealTypeLabel(row.mealType)}`
}

/** A row's second line, under its day: "Dinner · 45 min"; a skipped meal only says so. */
export function rowLine(row: PlanMeal, today: Day, withDay: boolean): string {
	const what = row.status === "skipped" ? "Skipped" : mealTypeLabel(row.mealType)
	const time = row.status === "skipped" ? undefined : durationLabel(row.totalMinutes)
	return [withDay ? dayLabel(row.date, today) : null, what, time].filter(Boolean).join(" · ")
}

/** "35 min", "2 hr", "2 hr 20 min" (durations only: never a clock time or a deadline). */
export function durationLabel(minutes: number | undefined): string | undefined {
	if (!minutes || minutes <= 0) return undefined
	return formatDuration(Math.round(minutes))
}

export const STATUS_WORD: Record<MealStatus, string> = {
	suggested: "Suggested",
	planned: "Planned",
	cooked: "Cooked",
	skipped: "Skipped",
}
