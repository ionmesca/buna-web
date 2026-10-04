import { describe, expect, test } from "vitest"
import { cookRecipeSchema } from "@/backend/schemas/cook"
import { categoryIcon, servingsLine, stepChips } from "./ingredients"

const recipe = cookRecipeSchema.parse({
	_id: "r1",
	title: "Pancakes",
	ingredients: [
		{ name: "Eggs", amount: 2, category: "Dairy" },
		{ displayName: "Plain flour", name: "flour", amount: 120, unit: "g" },
	],
	steps: [{ text: "Mix.", ingredientIndices: [1, 0, 7] }, { text: "Fry." }],
	preparation: {
		implicitUses: [
			{ name: "Salt", stepIndex: 0 },
			{ name: "Oil", stepIndex: 1 },
		],
	},
})

describe("Cook's ingredient chips", () => {
	test("a step shows its linked ingredients in the step's order, then preparation uses as text", () => {
		const chips = stepChips(recipe, 0, "original", 1)
		expect(chips.map((c) => [c.name, c.icon])).toEqual([
			["Plain flour", "packaged"],
			["Eggs", "dairy"],
			["Salt", undefined],
		])
	})

	test("a step with nothing linked has no chips but its own uses", () => {
		expect(stepChips(recipe, 1, "original", 1).map((c) => c.name)).toEqual(["Oil"])
		expect(stepChips(recipe, 9, "original", 1)).toEqual([])
	})

	test("the aisle picks the glyph, case-blind, with a packet for anything else", () => {
		expect(categoryIcon("Produce")).toBe("produce")
		expect(categoryIcon(undefined)).toBe("packaged")
	})

	test("the servings line names the lens, and drops servings a recipe does not state", () => {
		expect(servingsLine(4, "metric")).toBe("Serves 4 · In metric")
		expect(servingsLine(undefined, "original")).toBe("As written")
	})
})
