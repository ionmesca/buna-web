// A recipe in parts is counted part by part; one without parts reads as it always did.

import { describe, expect, test } from "vitest"
import { cookRecipeSchema } from "@/backend/schemas/cook"
import { partIngredients, placeInWords, placeName, placeOf, stepRuns, usedUp } from "./parts"

const cake = cookRecipeSchema.parse({
	_id: "cake",
	ingredients: [
		{ name: "Crackers", section: "Crust" },
		{ name: "Butter", section: "Crust" },
		{ name: "Cream cheese", section: "Filling" },
		{ name: "Salt" },
	],
	steps: [
		{ text: "Warm the oven." },
		{ text: "Crush the crackers.", section: "Crust", ingredientIndices: [0] },
		{ text: "Melt the butter.", section: " Crust ", ingredientIndices: [1, 3] },
		{ text: "Beat the cheese.", section: "Filling", ingredientIndices: [2, 3] },
		{ text: "Brush the crust again.", section: "Crust", ingredientIndices: [1] },
	],
})
const plain = cookRecipeSchema.parse({
	_id: "plain",
	ingredients: [{ name: "Rice" }, { name: "Water" }],
	steps: [
		{ text: "Rinse.", ingredientIndices: [0] },
		{ text: "Boil.", ingredientIndices: [1] },
	],
})

describe("where a step is", () => {
	test("steps count within their part, and a part that comes back starts over", () => {
		expect(stepRuns(cake.steps)).toEqual([
			{ first: 0, count: 1 },
			{ part: "Crust", first: 1, count: 2 },
			{ part: "Filling", first: 3, count: 1 },
			{ part: "Crust", first: 4, count: 1 },
		])
		expect(placeOf(cake.steps, 2)).toEqual({ part: "Crust", n: 2, of: 2 })
		expect(cake.steps.map((_, i) => placeName(placeOf(cake.steps, i)))).toEqual([
			"Step 1",
			"Crust, step 1",
			"Crust, step 2",
			"Filling, step 1",
			"Crust, step 1",
		])
	})

	test("steps without a part among parts keep the recipe's own numbers", () => {
		const loose = [{ section: "Crust" }, { section: "Crust" }, { section: " " }, {}]
		expect(placeOf(loose, 3)).toEqual({ n: 4, of: 4 })
		expect(placeInWords(placeOf(loose, 2))).toBe("step 3")
		expect(placeInWords(placeOf(loose, 1))).toBe("Crust, step 2")
	})

	test("without parts it is one run, and no steps at all is not a fault", () => {
		expect(placeOf(plain.steps, 1)).toEqual({ n: 2, of: 2 })
		expect(placeOf([], 0)).toEqual({ n: 1, of: 0 })
	})
})

describe("what to have at hand", () => {
	test("the part's own lines and what its steps take from elsewhere; all of it without parts", () => {
		expect(partIngredients(cake, 1)).toEqual([0, 1, 3])
		expect(partIngredients(cake, 3)).toEqual([2, 3])
		expect(partIngredients(cake, 0)).toEqual([0, 1, 2, 3])
		expect(partIngredients(plain, 0)).toEqual([0, 1])
	})

	test("something is used up when no step from here on takes it", () => {
		expect([...usedUp(cake, 0)]).toEqual([])
		expect([...usedUp(cake, 3)]).toEqual([0])
		expect([...usedUp(cake, 4)].sort()).toEqual([0, 2, 3])
	})
})
