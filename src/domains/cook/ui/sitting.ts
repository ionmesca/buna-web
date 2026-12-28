// Where a cook sitting is remembered in this browser. The Cook machine's state (step, timers) lives
// in localStorage per meal or recipe, so a reload, or closing and reopening Cook, resumes it and
// the next dish of a dinner inherits the timers still running. The operation id of a dish's cook
// lives in sessionStorage, so the finish press and Done's answer (even after a reload) are one write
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
	/** The cook itself is written: what is left to say is how it went. */
	cooked?: boolean
	/** Done has written all there was: coming back to its page (the browser's Forward) writes nothing. */
	over?: boolean
}

/** This dish's sitting in this tab: the one Cook's finish began, or a fresh one. */
export function sittingFor(
	recipeId: string,
	meal: MealAddress | undefined,
	store: Store = session,
	mint: () => string = () => crypto.randomUUID(),
): Sitting {
	const known = read(recipeId, meal, store)
	if (known) return known
	const fresh = { operationId: mint() }
	store.set(sittingKey(recipeId, meal), JSON.stringify(fresh))
	return fresh
}

/** The finish press begins one. What the last one wrote was another cook; what failed is tried again. */
export function beginSitting(
	recipeId: string,
	meal: MealAddress | undefined,
	store: Store = session,
	mint?: () => string,
): Sitting {
	const known = read(recipeId, meal, store)
	if (known?.cooked || known?.over) store.remove(sittingKey(recipeId, meal))
	return sittingFor(recipeId, meal, store, mint)
}

function read(recipeId: string, meal: MealAddress | undefined, store: Store): Sitting | undefined {
	try {
		const known = JSON.parse(store.get(sittingKey(recipeId, meal)) ?? "null") as Sitting | null
		return typeof known?.operationId === "string" ? known : undefined
	} catch {
		// unreadable: start again
		return undefined
	}
}

/** The finish press has cooked the planned dish. */
export function noteCooked(
	recipeId: string,
	meal: MealAddress | undefined,
	store: Store = session,
) {
	const sitting = { ...sittingFor(recipeId, meal, store), cooked: true }
	store.set(sittingKey(recipeId, meal), JSON.stringify(sitting))
}

/** Done saved. */
export function closeSitting(
	recipeId: string,
	meal: MealAddress | undefined,
	store: Store = session,
) {
	const sitting = { ...sittingFor(recipeId, meal, store), over: true }
	store.set(sittingKey(recipeId, meal), JSON.stringify(sitting))
}

function sittingKey(recipeId: string, meal: MealAddress | undefined) {
	return `buna.cook.sitting.${recipeId}.${meal?.slotId ?? "-"}.${meal?.dishId ?? "-"}`
}
