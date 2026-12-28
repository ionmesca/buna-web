// The cooks that were put down for a moment: begun, not finished, and not on screen. They are remembered
// in this browser, so the pill that leads back to one is still there after a reload. What a cook is at (its
// step, its timers) is Cook's to keep; this holds only what names it, for the Plan and the recipe too.
import { useSyncExternalStore } from "react"

export interface CookInHand {
	/** Where Cook keeps its step and timers: one for a meal, or for a recipe from the Library. */
	key: string
	/** The way back in. */
	href: string
	title: string
	image?: string
	recipeId: string
	slotId?: string
	dishId?: string
	/** The account it belongs to. */
	by: string | null
}

const KEY = "buna.cook.inhand"
const NONE: readonly CookInHand[] = []

function read(): readonly CookInHand[] {
	try {
		const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]")
		if (!Array.isArray(kept)) return NONE
		return kept.filter(
			(cook) =>
				typeof cook?.key === "string" &&
				typeof cook.title === "string" &&
				typeof cook.recipeId === "string" &&
				String(cook.href).startsWith("/recipes/"),
		)
	} catch {
		return NONE
	}
}

let all: readonly CookInHand[] | undefined
/** On screen now, so not in hand. */
let onScreen: string | null = null
let inHand: readonly CookInHand[] = NONE
/** Those of them that pages lead back to. */
let open: readonly CookInHand[] = NONE
const setAside = new Set<string>()
/** A cook has just left the screen, and nothing has taken the keyboard's place yet. */
let left = false
const listeners = new Set<() => void>()

function show(next: readonly CookInHand[]) {
	all = next
	inHand = next.filter((cook) => cook.key !== onScreen)
	lead()
}

function lead() {
	open = inHand.filter((cook) => !setAside.has(cook.key))
	for (const listener of [...listeners]) listener()
}

function write(next: readonly CookInHand[]) {
	try {
		if (next.length) localStorage.setItem(KEY, JSON.stringify(next))
		else localStorage.removeItem(KEY)
	} catch {
		// Full or blocked: a reload forgets the way back.
	}
	show(next)
}

function ready() {
	if (!all) {
		all = read()
		inHand = all
		open = all
	}
	return all
}

const same = (a: CookInHand | undefined, b: CookInHand) => JSON.stringify(a) === JSON.stringify(b)

export const cooksInHand = {
	/** The last one put down first. */
	get: (): readonly CookInHand[] => {
		ready()
		return inHand
	},
	/** There is something to come back to. */
	keep(cook: CookInHand) {
		const [first] = ready()
		if (!same(first, cook)) write([cook, ...ready().filter((other) => other.key !== cook.key)])
	},
	/** Begun, also while it is on screen. */
	has: (key: string) => ready().some((cook) => cook.key === key),
	drop(key: string) {
		if (ready().some((cook) => cook.key === key)) write(ready().filter((cook) => cook.key !== key))
	},
	/** This cook is on screen, until what is returned is called. */
	show(key: string) {
		onScreen = key
		left = false
		show(ready())
		return () => {
			if (onScreen !== key) return
			onScreen = null
			left = true
			show(ready())
		}
	},
	/** Its dish is cooked: no page leads back to it, until what is returned is called. */
	setAside(key: string) {
		setAside.add(key)
		lead()
		return () => {
			setAside.delete(key)
			lead()
		}
	},
	/** Whether Cook was on screen a moment ago: for the one who asks first. */
	justLeft() {
		const was = left
		left = false
		return was
	},
	subscribe(listener: () => void) {
		if (!listeners.size) window.addEventListener("storage", fromAnotherTab)
		listeners.add(listener)
		return () => {
			listeners.delete(listener)
			if (!listeners.size) window.removeEventListener("storage", fromAnotherTab)
		}
	},
}

/** Finished or stopped in another tab: it is over here too. */
function fromAnotherTab(event: StorageEvent) {
	if (event.key === KEY || event.key === null) show(read())
}

export function useCooksInHand(): readonly CookInHand[] {
	return useSyncExternalStore(cooksInHand.subscribe, cooksInHand.get)
}

/** Whether this recipe, or this dish of a meal, is the one that was put down. */
export function useInHand(at: { recipeId?: string; slotId?: string; dishId?: string }): boolean {
	return useSyncExternalStore(cooksInHand.subscribe, () => ready() && open).some((cook) =>
		at.slotId
			? cook.slotId === at.slotId && (!at.dishId || !cook.dishId || cook.dishId === at.dishId)
			: !cook.slotId && cook.recipeId === at.recipeId,
	)
}
