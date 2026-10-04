// Where a cook sitting is remembered in this browser. The Cook machine's state (step, timers) lives
// in localStorage per meal or recipe, so a reload, or closing and reopening Cook, resumes it and
// the next dish of a dinner inherits the timers still running. The operation id of a dish's cook
// lives in sessionStorage, so the finish press and Done's Save (even after a reload) are one write
// to the backend. Storage that throws or is missing degrades to a fresh cook.
import type { MealAddress } from "../rules"

export interface Store {
	get(key: string): string | null
	set(key: string, value: string): void
	remove(key: string): void
}

function wrap(storage: () => Storage): Store {
	return {
		get: (key) => {
			try {
				return storage().getItem(key)
			} catch {
				return null
			}
		},
		set: (key, value) => {
			try {
				storage().setItem(key, value)
			} catch {
				// full or blocked: the cook goes on without being remembered
			}
		},
		remove: (key) => {
			try {
				storage().removeItem(key)
			} catch {
				// nothing to forget
			}
		},
	}
}

export const local = wrap(() => window.localStorage)
export const session = wrap(() => window.sessionStorage)

/** One saved cook per meal (every dish of a dinner shares the timers) or per Library recipe. */
export function cookKey(recipeId: string, meal: MealAddress | undefined): string {
	return meal ? `buna.cook.meal.${meal.slotId}` : `buna.cook.recipe.${recipeId}`
}

export interface Sitting {
	/** The id that makes this dish's cook one write, however often it is sent. */
	operationId: string
	/** The household's count with this cook in it, taken before the cook was written. */
	count?: number
}

/** This dish's sitting in this tab: the one Cook's finish began, or a fresh one. */
export function sittingFor(
	recipeId: string,
	meal: MealAddress | undefined,
	store: Store = session,
	mint: () => string = () => crypto.randomUUID(),
): Sitting {
	const key = sittingKey(recipeId, meal)
	try {
		const known = JSON.parse(store.get(key) ?? "null") as Sitting | null
		if (known && typeof known.operationId === "string") return known
	} catch {
		// unreadable: start again
	}
	const fresh = { operationId: mint() }
	store.set(key, JSON.stringify(fresh))
	return fresh
}

/**
 * The finish press: remember the count before the write can land and move it. The first press
 * wins: a press again after a lost answer must not count the cook that already landed.
 */
export function noteCount(
	recipeId: string,
	meal: MealAddress | undefined,
	count: number,
	store: Store = session,
): Sitting {
	const known = sittingFor(recipeId, meal, store)
	const sitting = { ...known, count: known.count ?? count }
	store.set(sittingKey(recipeId, meal), JSON.stringify(sitting))
	return sitting
}

/** Done saved: the next cook of this dish is a new one. */
export function endSitting(
	recipeId: string,
	meal: MealAddress | undefined,
	store: Store = session,
) {
	store.remove(sittingKey(recipeId, meal))
}

function sittingKey(recipeId: string, meal: MealAddress | undefined) {
	return `buna.cook.sitting.${recipeId}.${meal?.slotId ?? "-"}.${meal?.dishId ?? "-"}`
}
