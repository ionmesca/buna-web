// The allergen adapter (plan 1.7a): every Keep off chip reaches the backend three ways (the BIG_9
// enum when one exists, ingredient words, a safety line), nothing picked is dropped, and typed
// words widen to the EU groups they belong to, never narrow.
import { describe, expect, test } from "vitest"
import {
	EU_ALLERGENS,
	keepOffLines,
	keepOffWrites,
	mapTypedWord,
	QUICK_PICKS,
	safetyLinesFor,
} from "./allergens"

describe("every EU chip", () => {
	test.each(EU_ALLERGENS.map((chip) => [chip]))("%s writes something the planner reads", (chip) => {
		const writes = keepOffWrites([{ item: chip, who: "Everyone" }])
		expect(writes.excludeAllergens.length + writes.excludeIngredients.length).toBeGreaterThan(0)
		expect(writes.safetyLines).toEqual([`- Household: no ${chip.toLowerCase()}`])
	})

	test("the fourteen are the regulation's names, and the quick picks come first", () => {
		expect(EU_ALLERGENS).toHaveLength(14)
		expect(EU_ALLERGENS.slice(0, QUICK_PICKS.length)).toEqual([...QUICK_PICKS])
	})
})

test("the enum gets only the backend's nine; the rest travel as ingredient words", () => {
	const writes = keepOffWrites([
		{ item: "Peanuts", who: "Everyone" },
		{ item: "Molluscs", who: "Everyone" },
		{ item: "Celery", who: "Everyone" },
	])
	expect(writes.excludeAllergens).toEqual(["peanut"])
	expect(writes.excludeIngredients).toEqual(
		expect.arrayContaining(["peanut", "groundnut", "squid", "mussel", "celery", "celeriac"]),
	)
})

test("tree nuts and crustaceans carry their words as well as their enum", () => {
	const writes = keepOffWrites([
		{ item: "Tree nuts", who: "Everyone" },
		{ item: "Crustaceans", who: "Mia" },
	])
	expect(writes.excludeAllergens).toEqual(["shellfish", "treenut"])
	expect(writes.excludeIngredients).toEqual(expect.arrayContaining(["cashew", "pine nut", "prawn"]))
})

describe("the words reach every spelling a recipe uses", () => {
	// The backend's filter: a lower-cased substring of the title and ingredient lines.
	const caught = (words: string[], line: string) =>
		words.some((word) => line.toLowerCase().includes(word))

	test.each([
		["Sulphites", "Contains sulfites"],
		["Sulphites", "150 ml white wine (sulphites)"],
		["Sulphites", "dried apricots, sulfur dioxide"],
		["Molluscs", "1 kg mussels"],
		["Mushrooms", "1 portobello mushroom"],
		["Berries", "berry compote"],
		["Berries", "200 g berries"],
	])("%s keeps off “%s”", (item, line) => {
		expect(caught(keepOffWrites([{ item, who: "Everyone" }]).excludeIngredients, line)).toBe(true)
	})
})

test("a typed word becomes an ingredient exclusion and a safety line, word for word", () => {
	const writes = keepOffWrites([{ item: "Coriander", who: "Everyone" }])
	expect(writes).toEqual({
		excludeAllergens: [],
		excludeIngredients: ["coriander"],
		safetyLines: ["- Household: no coriander"],
	})
})

test("a pick for one person names that person; everyone's are the household's", () => {
	expect(
		safetyLinesFor([
			{ item: "Peanuts", who: "Mia" },
			{ item: "Sesame", who: "Everyone" },
			{ item: "Peanuts", who: "Mia" },
		]),
	).toEqual(["- Mia: no peanuts", "- Household: no sesame"])
})

test("nothing picked writes nothing", () => {
	expect(keepOffWrites([])).toEqual({
		excludeAllergens: [],
		excludeIngredients: [],
		safetyLines: [],
	})
})

describe("mapTypedWord", () => {
	test("an EU name picks its own chip, in any case or number", () => {
		expect(mapTypedWord("sesame")).toEqual({ widened: false, items: ["Sesame"] })
		expect(mapTypedWord("EGG")).toEqual({ widened: false, items: ["Eggs"] })
	})

	test("known words widen to every group they belong to", () => {
		expect(mapTypedWord("shellfish")).toEqual({ widened: true, items: ["Crustaceans", "Molluscs"] })
		expect(mapTypedWord("nuts")).toEqual({ widened: true, items: ["Tree nuts", "Peanuts"] })
		expect(mapTypedWord("cashews")).toEqual({ widened: true, items: ["Tree nuts"] })
		expect(mapTypedWord("yogurt")).toEqual({ widened: true, items: ["Milk"] })
		expect(mapTypedWord("peanut butter")).toEqual({ widened: true, items: ["Peanuts", "Milk"] })
	})

	test("anything else stays the person's own word", () => {
		expect(mapTypedWord("coriander")).toBeNull()
		expect(mapTypedWord("   ")).toBeNull()
	})
})

test("the lines under the plan name EU groups as 'Nothing with', own words as planned around", () => {
	expect(keepOffLines([])).toEqual([])
	expect(
		keepOffLines([
			{ item: "Crustaceans", who: "Everyone" },
			{ item: "Molluscs", who: "Everyone" },
			{ item: "Peanuts", who: "Mia" },
		]),
	).toEqual(["Nothing with crustaceans, molluscs or peanuts"])
	expect(
		keepOffLines([
			{ item: "Coriander", who: "Everyone" },
			{ item: "Sesame", who: "Everyone" },
			{ item: "Olives", who: "Sam" },
		]),
	).toEqual([
		"Nothing with sesame",
		"Planned around coriander and olives. Check labels when you shop",
	])
})
