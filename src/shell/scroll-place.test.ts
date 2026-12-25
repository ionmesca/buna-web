import { expect, test } from "vitest"
import { samePlace } from "./scroll-place"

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
