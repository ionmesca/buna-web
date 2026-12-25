// Cook and Done's pure rules (no React, no backend): the Done count and its copy, the finish
// button's words, the timers a step offers, the cook URL's meal address, and Cook's keys.
// Mirrors native CookView.swift, CookTimers.swift, DoneView.swift and RecipeDetail.swift.

import { statedMinutes } from "./statedTime"

export { statedMinutes }

export type Readiness = "extracted" | "needs_review" | "cook_ready"

/** "1st", "2nd", "3rd", "4th", "11th", "21st", "112th". */
export function ordinal(n: number): string {
	const tens = n % 100
	if (tens >= 11 && tens <= 13) return `${n}th`
	const suffix = ["th", "st", "nd", "rd"][n % 10] ?? "th"
	return `${n}${n % 10 > 3 ? "th" : suffix}`
}

/** The cook being finished, counted (native `max(1, timesMade + 1)`). */
export function nextCookCount(timesMade: number | undefined): number {
	return Math.max(1, Math.floor(timesMade ?? 0) + 1)
}

export function doneSubtitle(title: string, count: number): string {
	return `${title} · your ${ordinal(count)} time`
}

/** "I cooked it" (one dish), "{dish} done" (more to follow), "We ate it" (last of several). */
export function finishLabel(dish: { title: string; count: number; hasNext: boolean }): string {
	if (dish.count <= 1) return "I cooked it"
	return dish.hasNext ? `${dish.title} done` : "We ate it"
}

/** What waits after this dish: "Next: Mexican red rice, about 25 minutes." */
export function nextDishLine(next: { title: string; minutes?: number }): string {
	const about = next.minutes && `, about ${next.minutes} minute${next.minutes === 1 ? "" : "s"}`
	return `Next: ${next.title}${about || ""}.`
}

/** "m:ss", minutes uncapped ("90:00"), never negative. */
export function formatClock(seconds: number): string {
	const s = Math.max(0, Math.floor(seconds))
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

const DANGLERS = new Set(["and", "or", "with", "the", "a", "an", "to", "of", "in"])

/** A calm name for a timer from its step: the first clause, four words, no dangling connective. */
export function timerName(text: string): string {
	const clause = text.split(/[,.]/)[0] ?? text
	const words = clause.split(/\s+/).filter(Boolean).slice(0, 4)
	while (words.length > 1 && DANGLERS.has(words.at(-1)?.toLowerCase() ?? "")) words.pop()
	return words.join(" ")
}

export interface StepTimerSource {
	text: string
	timerMinutes?: number
	timers?: ReadonlyArray<{ id: string; label: string; durationMinutes: number }>
}

export interface StepTimer {
	/** Unique within the recipe: "{step}:{timer id}". */
	id: string
	stepIndex: number
	label: string
	seconds: number
}

/**
 * The timers a step offers. A recipe never imported, or a cook-ready import, offers all of them.
 * Any other import offers a timer only when the step's own text states that time: the cook reads
 * that text anyway, so the timer is as right as the step, and a time the model made up stays off
 * (owner ruling, 2026-11-12). `timers` wins; an old single `timerMinutes` is one timer.
 */
export function stepTimers(
	step: StepTimerSource,
	stepIndex: number,
	readiness: Readiness | undefined,
): StepTimer[] {
	const certified = readiness === undefined || readiness === "cook_ready"
	const stated = certified ? [] : statedMinutes(step.text)
	const offered = (minutes: number) =>
		minutes > 0 && (certified || stated.some((m) => Math.abs(m - minutes) < 0.01))
	const declared = (step.timers ?? [])
		.filter((t) => offered(t.durationMinutes))
		.map((t) => ({
			id: `${stepIndex}:${t.id}`,
			stepIndex,
			label: t.label,
			seconds: Math.round(t.durationMinutes * 60),
		}))
	if (declared.length > 0 || (step.timers?.length ?? 0) > 0) return declared
	if (!step.timerMinutes || !offered(step.timerMinutes)) return []
	return [
		{
			id: `${stepIndex}:legacy`,
			stepIndex,
			label: timerName(step.text),
			seconds: Math.round(step.timerMinutes * 60),
		},
	]
}

/** A planned meal: the slot, and the dish when the evening has several. */
export interface MealAddress {
	slotId: string
	dishId?: string
}

/**
 * The meal a cook belongs to, from the URL's `slot` and `dish` (the Read page's shape, so the menu,
 * Cook and Done agree on the dish). A dish without its meal means nothing and is dropped.
 */
export function mealFromSearch(search: {
	slot?: string | undefined
	dish?: string | undefined
}): MealAddress | undefined {
	if (!search.slot) return undefined
	return search.dish ? { slotId: search.slot, dishId: search.dish } : { slotId: search.slot }
}

/**
 * `/recipes/$id/cook` (or `/done`) with `slot`, `dish`, the Read page's `servings` and the 1-based
 * `step` when given.
 */
export function cookPath(
	recipeId: string,
	options: { meal?: MealAddress; servings?: number; step?: number; done?: boolean },
): string {
	const search = new URLSearchParams()
	if (options.meal) {
		search.set("slot", options.meal.slotId)
		if (options.meal.dishId) search.set("dish", options.meal.dishId)
	}
	if (options.servings !== undefined && !options.done)
		search.set("servings", String(options.servings))
	if (options.step !== undefined && !options.done) search.set("step", String(options.step))
	const query = search.toString()
	const page = options.done ? "done" : "cook"
	return `/recipes/${encodeURIComponent(recipeId)}/${page}${query ? `?${query}` : ""}`
}

export type CookKeyIntent = "next" | "previous" | "timer" | "ingredients" | "escape"

/**
 * What a key means on the Cook surface (brief 8.6): → ↓ Space J next, ← ↑ K back, T timer,
 * I ingredients, Esc peels one layer. Space is always Next, even on a focused button; Enter is the
 * focused button's own. Text fields keep every key but Esc; modified keys belong to the browser.
 */
export function cookKeyIntent(event: {
	key: string
	inField: boolean
	onButton: boolean
	modified?: boolean
}): CookKeyIntent | null {
	if (event.modified) return null
	if (event.key === "Escape") return "escape"
	if (event.inField) return null
	switch (event.key) {
		case "ArrowRight":
		case "ArrowDown":
		case " ":
		case "j":
		case "J":
			return "next"
		case "ArrowLeft":
		case "ArrowUp":
		case "k":
		case "K":
			return "previous"
		case "t":
		case "T":
			return "timer"
		case "i":
		case "I":
			return "ingredients"
		default:
			return null
	}
}

/** What Cook needs of a planned meal (native PlanDTO): its dishes, in the meal's order. */
export interface QueueSlot {
	status: string
	dishes?: ReadonlyArray<QueueSource>
	dishesResolved?: ReadonlyArray<QueueSource>
}
interface QueueSource {
	dishId?: string
	recipeId?: string
	title?: string
	status?: string
	recipe?: { imageUrl?: string; thumbUrl?: string; times?: { total?: number } }
}

export interface QueueDish {
	dishId: string
	recipeId: string
	title: string
	cooked: boolean
	imageUrl?: string
	/** How long the recipe takes, when it says. */
	minutes?: number
}

export interface MealQueue {
	/** Every cookable dish of the meal, in its order (skipped dishes left out). */
	evening: QueueDish[]
	/** The dish on screen. */
	current: number
	/** The first dish still to cook after this one, wrapping to the top (decision one-dish-at-a-time). */
	next?: QueueDish
}

/** The dinner Cook is part of, or undefined when it cooks alone. */
export function mealQueue(
	slot: QueueSlot | undefined,
	recipeId: string,
	dishId: string | undefined,
): MealQueue | undefined {
	if (!slot) return undefined
	const evening = (slot.dishesResolved ?? slot.dishes ?? []).flatMap((dish) => {
		const status = dish.status ?? slot.status
		if (!dish.dishId || !dish.recipeId || status === "skipped") return []
		const cooked = status === "cooked"
		const { dishId, recipeId, title = "Dish", recipe } = dish
		const minutes = Math.trunc(recipe?.times?.total ?? 0) || undefined
		const imageUrl = recipe?.thumbUrl ?? recipe?.imageUrl
		return [{ dishId, recipeId, title, cooked, imageUrl, minutes }]
	})
	const current = evening.findIndex((d) => (dishId ? d.dishId === dishId : d.recipeId === recipeId))
	if (current < 0) return undefined
	const after = [...evening.slice(current + 1), ...evening.slice(0, current)]
	return { evening, current, next: after.find((d) => !d.cooked) }
}

/** Where the dish Cook is finishing stands on the plan now (another member may have changed it). */
export type PlannedDish =
	| { kind: "holds"; dishId?: string; version?: number }
	| { kind: "changed" }
	| { kind: "gone" }

/**
 * Whether a planned meal still holds this recipe at this dish. A swap keeps the dish's id and
 * changes its recipe, so the id alone cannot tell. With no dish named, the meal's one dish, or the
 * dish of several that holds the recipe. The meal's version (`updatedAt`, else creation time) goes
 * back with the write, so a change after this read is refused by the backend.
 */
export function plannedDish(
	slot: (QueueSlot & { recipeId?: string; updatedAt?: number; _creationTime?: number }) | undefined,
	recipeId: string,
	dishId: string | undefined,
): PlannedDish {
	if (!slot) return { kind: "gone" }
	const version = slot.updatedAt ?? slot._creationTime
	const dishes = slot.dishesResolved ?? slot.dishes ?? []
	if (dishes.length === 0) {
		if (dishId || !slot.recipeId) return { kind: "gone" }
		return slot.recipeId === recipeId ? { kind: "holds", version } : { kind: "changed" }
	}
	const dish = dishId
		? dishes.find((d) => d.dishId === dishId)
		: dishes.length === 1
			? dishes[0]
			: dishes.find((d) => d.recipeId === recipeId)
	if (!dish) return dishId ? { kind: "gone" } : { kind: "changed" }
	if (dish.recipeId !== recipeId) return { kind: "changed" }
	return { kind: "holds", dishId: dish.dishId, version }
}

const pad = (n: number) => String(n).padStart(2, "0")

/** The local calendar day of an instant, "YYYY-MM-DD" (the backend's meal date keys). */
export function localDay(ms: number): string {
	const d = new Date(ms)
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** A calendar day moved by whole days; clock changes cannot shift it. */
export function addDays(day: string, days: number): string {
	const [y, m, d] = day.split("-").map(Number)
	const moved = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days))
	return `${moved.getUTCFullYear()}-${pad(moved.getUTCMonth() + 1)}-${pad(moved.getUTCDate())}`
}
