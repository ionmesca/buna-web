// The measure interface's contract, as Read, Cook and Shopping use it. Native writes a mixed number
// without a space ("1½ tbsp", RecipeAmount.pretty); the P0.3 stub guessed "1 ½" and was corrected.
import { describe, expect, test } from "vitest"
import {
	formatAmount,
	formatGroceryAmount,
	formatQuantity,
	unitsLensOptions,
	writtenIn,
} from "./index"

test("amounts read in kitchen fractions, in the recipe's own units or converted", () => {
	expect(formatAmount({ value: 0.5, unit: "cup" }, { lens: "original" })).toBe("½ cup")
	expect(formatAmount({ value: 250, unit: "g" }, { lens: "metric" })).toBe("250 g")
	expect(formatAmount({ value: 1, unit: "tbsp" }, { lens: "original", scale: 1.5 })).toBe("1½ tbsp")
	expect(formatAmount({ value: 2 }, { lens: "us" })).toBe("2")
	expect(formatAmount({ value: 1, unit: "cup" }, { lens: "metric" })).toBe("240 ml")
})

test("what is measured by the stick or the cup reads in grams in metric, and as written otherwise", () => {
	const butter = { value: 1, unit: "stick", name: "butter", weight: { grams: 113 } }
	expect(formatAmount(butter, { lens: "metric" })).toBe("113 g")
	expect(formatAmount(butter, { lens: "metric", scale: 2 })).toBe("225 g")
	expect(formatAmount(butter, { lens: "original" })).toBe("1 stick")
	expect(formatAmount(butter, { lens: "us" })).toBe("1 stick")
	const cheese = { value: 4, unit: "package", weight: { grams: 908, about: true } }
	expect(formatAmount(cheese, { lens: "metric" })).toBe("about 910 g")
	expect(formatAmount(cheese, { lens: "us" })).toBe("4 packages")
})

test("a Shopping line reads in decimals and converts the same way", () => {
	expect(formatGroceryAmount(0.5, "cup", "original")).toBe("0.5 cup")
	expect(formatGroceryAmount(1500, "g", "us")).toBe("3.3 lb")
	expect(formatGroceryAmount(2, "tbsp", "metric")).toBe("2 tbsp")
})

test("counts and the lens drawer read the same words everywhere", () => {
	expect(formatQuantity(1.25)).toBe("1¼")
	expect(unitsLensOptions("list").map((option) => [option.label, option.glyph])).toEqual([
		["Original", "mix"],
		["Metric", "g"],
		["US", "oz"],
	])
	expect(unitsLensOptions("recipe")[0]?.detail).toBe("As the recipe wrote it")
})

describe("what a recipe is written in", () => {
	const g = { unit: "g", unitKind: "mass", unitSystem: "metric" }
	const cup = { unit: "cup", unitKind: "volume", unitSystem: "us" }
	const eggs = { unitKind: "count" }
	const weighed = { unit: "can", unitCanonical: "g" }

	test.each([
		["one system", [g, eggs], "metric"],
		["both", [g, cup], "original"],
		["counts and spoons alone", [eggs, { unit: "tbsp", unitKind: "volume" }], undefined],
		["cups and a weighed can", [cup, weighed], "us"],
		["a weighed can alone", [weighed], "metric"],
		["a stick of butter and eggs", [eggs, { unit: "stick", weight: { grams: 113 } }], "us"],
	])("%s", (_, amounts, written) => {
		expect(writtenIn(amounts)).toBe(written)
	})
})
