import { expect, test } from "vitest"
import { samePlace, stepsBack, withoutSheets } from "./scroll-place"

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
