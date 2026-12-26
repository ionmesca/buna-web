import { describe, expect, test } from "vitest"
import {
	historyEntries,
	householdLine,
	inSections,
	listed,
	macros,
	mealGates,
	missingIngredients,
	nutritionSummary,
	recipeFacts,
	recipeKey,
	relativePast,
	shortDescription,
	stepIngredients,
} from "./rules"

const NOW = new Date(2026, 9, 4, 18, 0).getTime()
const daysAgo = (n: number) => NOW - n * 86_400_000

test("a route param is an id or a slug", () => {
	expect(recipeKey("jd7a3k9xq5mz2v8w1n4b6c0p3r5t7y9e")).toEqual({
		id: "jd7a3k9xq5mz2v8w1n4b6c0p3r5t7y9e",
	})
	expect(recipeKey("recipes_12")).toEqual({ id: "recipes_12" })
	expect(recipeKey("lemony-chickpea-stew")).toEqual({ slug: "lemony-chickpea-stew" })
	expect(recipeKey("ratatouille")).toEqual({ slug: "ratatouille" })
})

test("the facts under the title", () => {
	const facts = (source: Parameters<typeof recipeFacts>[0]) =>
		recipeFacts(source).map((fact) => fact.text)
	expect(
		facts({ times: { total: 35 }, nutrition: { calories: 1380, confidence: "medium" } }),
	).toEqual(["35 min", "1,380 kcal"])
	expect(facts({ times: {}, nutrition: { calories: 380, confidence: "none" } })).toEqual([])
})

test("a long description stops at a sentence well into it, or else at a word", () => {
	expect(shortDescription("  Warm\n and  soft. ")).toBe("Warm and soft.")
	expect(shortDescription(" ")).toBeUndefined()
	const opening = `${"warm ".repeat(40)}soup.`
	expect(shortDescription(`${opening} ${"soup ".repeat(80)}`)).toBe(opening)
	expect(shortDescription(`Yum! ${"soup ".repeat(80)}`)).toMatch(/^Yum! soup .* soup…$/)
	const cut = shortDescription("soup ".repeat(80))
	expect(cut).toMatch(/ soup…$/)
	expect(cut?.length).toBeLessThanOrEqual(321)
})

test("a list in words", () => {
	expect(listed(["Milk"])).toBe("Milk")
	expect(listed(["Milk", "Eggs", "Gluten"])).toBe("Milk, Eggs and Gluten")
})

test("macros weigh by their calories, and what is unknown is left out", () => {
	expect(macros({ proteinG: 21, fatG: 4.25 })).toEqual([
		{ name: "Protein", kcal: 84, text: "21 g" },
		{ name: "Fat", kcal: 38.25, text: "4.3 g" },
	])
	expect(macros(undefined)).toEqual([])
})

test("ingredients keep the parts they were written in", () => {
	const rows = [{ section: "Dough", n: 1 }, { n: 2 }, { section: "Dough", n: 3 }]
	expect(inSections(rows)).toEqual([
		{ title: undefined, items: [rows[1]] },
		{ title: "Dough", items: [rows[0], rows[2]] },
	])
})

test("an ingredient two steps use is counted in all", () => {
	const recipe = {
		ingredients: ["butter", "onion"],
		steps: [{ ingredientIndices: [0, 1, 1] }, { ingredientIndices: [0, 9] }],
	}
	expect(stepIngredients(recipe, { ingredientIndices: [0, 1, 1] })).toEqual([
		{ ingredient: "butter", shared: true },
		{ ingredient: "onion", shared: false },
	])
	expect(stepIngredients(recipe, { ingredientIndices: [9] })).toEqual([])
})

describe("the household line", () => {
	test.each([
		[0, "today"],
		[1, "yesterday"],
		[3, "3 days ago"],
		[10, "a week ago"],
		[20, "2 weeks ago"],
		[90, "3 months ago"],
		[400, "over a year ago"],
	])("%s days back reads %s", (days, phrase) => {
		expect(relativePast(daysAgo(days), NOW)).toBe(phrase)
	})

	test("says how often and when, and is absent when nothing happened", () => {
		expect(
			householdLine({ timesMade: 3, lastMadeAt: daysAgo(14), feedback: { up: 2, down: 1 } }, NOW),
		).toEqual({
			timesMade: 3,
			times: "3\u00a0times",
			when: "2\u00a0weeks\u00a0ago",
			up: 2,
			down: 1,
		})
		expect(householdLine({ timesMade: 0, feedback: { up: 1, down: 0 } }, NOW)?.timesMade).toBe(0)
		expect(householdLine({ timesMade: 0, feedback: { up: 0, down: 0 } }, NOW)).toBeNull()
		expect(householdLine({ timesMade: 1, feedback: { up: 0, down: 0 } }, NOW)?.times).toBe(
			"1\u00a0time",
		)
	})
})

test("nutrition shows what was measured, in UK label order, with an honest footnote", () => {
	const summary = nutritionSummary({
		calories: 380,
		fatG: 12.54,
		saturatedFatG: 0,
		sugarG: 6.04,
		sodiumMg: 640.7,
		source: "computed",
		confidence: "medium",
	})
	expect(summary?.caption).toBe("An estimate from the recipe's ingredients.")
	expect(summary?.rows).toEqual([
		{ label: "Calories", value: "380 kcal", subordinate: false },
		{ label: "Fat", value: "12.5 g", subordinate: false },
		{ label: "Saturated fat", value: "0 g", subordinate: true },
		{ label: "Sugars", value: "6 g", subordinate: true },
		{ label: "Sodium", value: "640 mg", subordinate: false },
	])
	expect(nutritionSummary({ proteinG: 3, source: "imported", confidence: "high" })).toMatchObject({
		caption: "As published by the recipe's source.",
	})
	expect(nutritionSummary({ source: "computed", confidence: "high" })).toBeNull()
})

test("history keeps feedback and Library cooks with something to say", () => {
	const events = [
		{ id: "a", eventType: "feedback", sentiment: "none" as const },
		{ id: "b", eventType: "manual", sentiment: "up" as const },
		{ id: "c", eventType: "manual", sentiment: "none" as const, note: "Too salty" },
		{ id: "d", eventType: "manual", sentiment: "none" as const },
		{ id: "e", eventType: "cooked", sentiment: "up" as const },
	]
	expect(historyEntries(events).map((e) => e.id)).toEqual(["a", "b", "c"])
})

test("still need: quantities the pantry does not hold, matched by id, name, then the plural fold", () => {
	const ingredients = [
		{ name: "olive-oil", ingredientId: "t-oil", amount: 2 },
		{ name: "Garlic", amount: 3 },
		{ name: "fresh tomatoes", amount: 4 },
		{ name: "salt" },
		{ name: "lemon", amount: 1 },
	]
	const pantry = [
		{ name: "Oil", ingredientId: "t-oil" },
		{ name: "garlic" },
		{ name: "Tomato" },
		{ name: "Salt" },
	]
	expect(missingIngredients(ingredients, pantry).map((i) => i.name)).toEqual(["lemon"])
})

describe("a planned meal's verbs on its Read page", () => {
	test("a planned meal today can be marked cooked, skipped and removed, and cooks", () => {
		expect(mealGates({ status: "planned", when: "today", alternatives: 2 })).toEqual({
			cookedAlready: true,
			skip: true,
			remove: true,
			swap: true,
			primary: "cook",
		})
	})
	test("Thursday's dinner cannot already be cooked; a suggestion is added, not cooked", () => {
		expect(mealGates({ status: "suggested", when: "future" })).toMatchObject({
			cookedAlready: false,
			skip: true,
			swap: false,
			primary: "accept",
		})
	})
	test("a past unmarked meal can still be marked or removed, not skipped or swapped", () => {
		expect(mealGates({ status: "planned", when: "past", alternatives: 3 })).toMatchObject({
			cookedAlready: true,
			skip: false,
			remove: true,
			swap: false,
		})
	})
	test("a cooked meal is a record: nothing to remove", () => {
		expect(mealGates({ status: "cooked", when: "past" })).toMatchObject({
			cookedAlready: false,
			skip: false,
			remove: false,
		})
	})
})
