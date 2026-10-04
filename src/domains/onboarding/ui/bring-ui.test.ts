import { expect, test } from "vitest"
import { findAsk, splitBrought } from "./bring-ui"

test("links become up to three imports; text without a link is one recipe", () => {
	expect(
		splitBrought(
			"https://a.test/soup, and https://b.test/stew. Also https://c.test/pie https://d.test/x",
		),
	).toEqual([
		{ url: "https://a.test/soup" },
		{ url: "https://b.test/stew" },
		{ url: "https://c.test/pie" },
	])
	expect(splitBrought("  Tomato soup: 4 tomatoes, simmer 20 min ")).toEqual([
		{ preExtractedText: "Tomato soup: 4 tomatoes, simmer 20 min" },
	])
	expect(splitBrought("   ")).toEqual([])
})

test("the find ask carries what the table keeps off", () => {
	expect(findAsk([])).toBe("Find and save 3 dinners we’d like, then plan the next 3 days.")
	expect(findAsk(["Nothing with peanuts"])).toBe(
		"Find and save 3 dinners we’d like, then plan the next 3 days. Nothing with peanuts.",
	)
})
