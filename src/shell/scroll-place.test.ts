import { afterEach, expect, test, vi } from "vitest"
import { backOnce, samePlace, stepsBack, withoutSheets } from "./scroll-place"

afterEach(() => void vi.useRealTimers())

const at = (pathname: string, search: Record<string, unknown> = {}) => ({ pathname, search })

test.each([
	["a sheet over the page", at("/plan"), at("/plan", { sheet: "add-meal", date: "2026-12-26" })],
	[
		"a sheet over History",
		at("/plan", { tab: "history" }),
		at("/plan", { tab: "history", meal: "a" }),
	],
	["the recipe beside the Plan", at("/plan"), at("/plan", { read: "a" })],
	["other servings", at("/recipes/a", { servings: 2 }), at("/recipes/a", { servings: 4 })],
	[
		"the same filters",
		at("/library", { tags: ["soup"] }),
		at("/library", { tags: ["soup"], sheet: "import" }),
	],
])("%s is the same place", (_, from, to) => {
	expect(samePlace(from, to)).toBe(true)
	expect(samePlace(to, from)).toBe(true)
})

test.each([
	["another page", at("/plan"), at("/library")],
	["the other tab", at("/plan"), at("/plan", { tab: "history" })],
	["another search", at("/library", { q: "soup" }), at("/library", { q: "soups" })],
	[
		"another filter",
		at("/library", { tags: ["soup"] }),
		at("/library", { tags: ["soup", "quick"] }),
	],
	["a past chat", at("/chat"), at("/chat", { session: "a" })],
])("%s is another place", (_, from, to) => {
	expect(samePlace(from, to)).toBe(false)
})

test("‹ counts the entries back to the page it names, the nearest one first", () => {
	expect(stepsBack(["/library"], "/library")).toBe(1)
	expect(stepsBack(["/recipes/a", "/library", "/plan", "/library"], "/library")).toBe(2)
	expect(stepsBack(["/plan"], "/library")).toBe(0)
	expect(stepsBack(undefined, "/library")).toBe(0)
})

test("‹ leads to the page, not back into what was open over it", () => {
	expect(withoutSheets({ q: "soup", sheet: "import" })).toEqual({ q: "soup" })
	expect(withoutSheets({ tab: "history", meal: "a" })).toEqual({ tab: "history" })
	expect(withoutSheets({ q: "soup" })).toBeNull()
	// Closing the recipe beside the list: Add a recipe is open in both, a meal gave way to its recipe.
	expect(withoutSheets({ q: "soup", sheet: "import" }, { sheet: "import", read: "a" })).toBeNull()
	expect(withoutSheets({ day: "a", meal: "a" }, { day: "a", read: "a" })).toEqual({ day: "a" })
})

test("going back takes a moment, and a second press in it does nothing", () => {
	vi.useFakeTimers()
	const went: number[] = []
	const heard = new Set<() => void>()
	const history = {
		go: (steps: number) => went.push(steps),
		subscribe: (hears: () => void) => {
			heard.add(hears)
			return () => heard.delete(hears)
		},
	}
	const arrived = vi.fn()
	const goBack = backOnce({ history } as unknown as Parameters<typeof backOnce>[0])
	expect([goBack(2, arrived), goBack(2, arrived)]).toEqual([true, false])
	for (const hears of heard) hears()
	expect(arrived).toHaveBeenCalledOnce()
	expect(goBack(1)).toBe(true)
	// The page kept the person there: going back works again after a moment.
	vi.advanceTimersByTime(499)
	expect(goBack(1)).toBe(false)
	vi.advanceTimersByTime(1)
	expect(goBack(1)).toBe(true)
	expect(went).toEqual([-2, -1, -1])
})
