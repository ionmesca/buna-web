// Native parity for the conversion table and kitchen fractions (UnitConversion.swift, RecipeAmount
// and RecipeIngredient.amountText). Every expectation is a literal a cook would read.
import { describe, expect, test } from "vitest"
import { formatAmount } from "./amounts"
import { formatDecimal, formatGroceryAmount, formatQuantity, systemOf } from "./rules"

describe("kitchen fractions", () => {
	test.each([
		[1.25, "1¼"],
		[0.5, "½"],
		[0.125, "⅛"],
		[2, "2"],
		[1.333, "1⅓"],
		[2.66, "2⅔"],
		[1.99, "2"],
		[1.02, "1"],
		[0.7, "⅔"],
		[0.8, "0.8"],
		[1.45, "1.45"],
		[0, "0"],
	])("%s reads %s", (value, expected) => {
		expect(formatQuantity(value)).toBe(expected)
	})
})

describe("a Shopping line through the lens", () => {
	test.each([
		[500, "g", "us", "1.1 lb"],
		[250, "g", "us", "8.8 oz"],
		[8, "oz", "metric", "226.8 g"],
		[5, "cups", "metric", "1.2 l"],
		[2, "kg", "us", "4.4 lb"],
		[1000, "ml", "us", "1.1 qt"],
		[250, "g", "metric", "250 g"],
		[3, "pcs", "metric", "3 pcs"],
		[1, "Tablespoon", "metric", "1 Tablespoon"],
		[1.5, "cup", "original", "1.5 cup"],
	] as const)("%s %s under %s reads %s", (amount, unit, lens, expected) => {
		expect(formatGroceryAmount(amount, unit, lens)).toBe(expected)
	})

	test("a unit named like an object member is an unknown unit, never a crash", () => {
		for (const unit of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
			expect(formatGroceryAmount(1, unit, "metric")).toBe(`1 ${unit}`)
			expect(formatGroceryAmount(1, unit, "us")).toBe(`1 ${unit}`)
			expect(systemOf(unit)).toBeUndefined()
			expect(formatAmount({ value: 2, unit }, { lens: "metric" })).toBe(`2 ${unit}`)
		}
	})

	test("an exact tie rounds to even, like native's printf", () => {
		expect(formatDecimal(0.125)).toBe("0.12")
		expect(formatDecimal(0.375)).toBe("0.38")
		expect(formatDecimal(1.25, 1)).toBe("1.2")
		expect(formatDecimal(1.45, 1)).toBe("1.4")
		expect(formatDecimal(1.55, 1)).toBe("1.6")
		expect(formatDecimal(2.5, 0)).toBe("2")
		expect(formatGroceryAmount(0.125, "cup", "original")).toBe("0.12 cup")
	})

	test("a line with no number or no unit reads what it has", () => {
		expect(formatGroceryAmount(undefined, "bunch", "us")).toBe("bunch")
		expect(formatGroceryAmount(2, undefined, "us")).toBe("2")
		expect(formatGroceryAmount(undefined, "  ", "metric")).toBeUndefined()
	})
})

describe("a recipe ingredient through the lens", () => {
	test("the importer's canonical measure wins over the written unit", () => {
		const cup = { value: 1, unit: "cup", amountCanonical: 236.6, unitCanonical: "ml" }
		expect(formatAmount(cup, { lens: "metric" })).toBe("235 ml")
		expect(formatAmount(cup, { lens: "metric", scale: 2 })).toBe("475 ml")
		expect(formatAmount(cup, { lens: "original" })).toBe("1 cup")
	})

	test("a recipe written in US measures stays put under the US lens, us_fda included", () => {
		const cup = {
			value: 1,
			unit: "cup",
			unitSystem: "us_fda",
			amountCanonical: 236.6,
			unitCanonical: "ml",
		}
		expect(formatAmount(cup, { lens: "us" })).toBe("1 cup")
	})

	test("counts and spoons never convert", () => {
		expect(formatAmount({ value: 3, unit: "cloves", unitKind: "count" }, { lens: "us" })).toBe(
			"3 cloves",
		)
		expect(formatAmount({ value: 2, unit: "oz", unitKind: "count" }, { lens: "metric" })).toBe(
			"2 oz",
		)
		expect(formatAmount({ value: 2, unit: "tablespoons" }, { lens: "metric" })).toBe(
			"2 tablespoons",
		)
		expect(
			formatAmount({ value: 1, unit: "tablespoon", unitNormalized: "tbsp" }, { lens: "us" }),
		).toBe("1 tablespoon")
	})

	test("a unit only the canonical pair can place still converts", () => {
		const dl = { value: 2, unit: "dl", amountCanonical: 200, unitCanonical: "ml" }
		expect(formatAmount(dl, { lens: "us" })).toBe("6¾ fl oz")
	})

	test("a converted amount is one a scale can show", () => {
		expect(formatAmount({ value: 0.25, unit: "oz" }, { lens: "metric" })).toBe("7 g")
		expect(formatAmount({ value: 0.01, unit: "oz" }, { lens: "metric" })).toBe("0.3 g")
	})

	test("a cup of flour is what it weighs, or stays a cup; a cup of milk is 240 ml", () => {
		const cup = { value: 2, unit: "cups" }
		expect(formatAmount({ ...cup, name: "plain-flour" }, { lens: "metric" })).toBe("2 cups")
		expect(formatAmount({ ...cup, name: "Whole milk" }, { lens: "metric" })).toBe("480 ml")
		const weighed = { ...cup, name: "flour", amountCanonical: 250, unitCanonical: "g" }
		expect(formatAmount(weighed, { lens: "metric" })).toBe("250 g")
	})

	test.each([
		[{ value: 250, unit: "g" }, 5, "original", "1.25 kg"],
		[{ value: 125, unit: "g" }, 2.5, "original", "315 g"],
		[{ value: 400, unit: "ml" }, 5, "original", "2 l"],
		[{ value: 1, unit: "bunch" }, 5, "original", "5 bunches"],
		[{ value: 3, unit: "cloves" }, 0.25, "original", "¾ clove"],
		[{ value: 1, unit: "cup" }, 0.0625, "original", "1 tbsp"],
		[{ value: 1, unit: "tsp" }, 6, "original", "2 tbsp"],
		[{ value: 0.5, unit: "tsp" }, 0.1, "original", "a pinch"],
		[{ value: 3, unit: undefined }, 1.25, "original", "4"],
		[{ value: 0.5, unit: "g", name: "saffron" }, 1, "us", "0.5 g"],
		[{ value: 15, unit: "ml", name: "vinegar" }, 1, "us", "1 tbsp"],
	] as const)("%o times %s under %s reads %s", (amount, scale, lens, text) => {
		expect(formatAmount(amount, { lens, scale })).toBe(text)
	})

	test("a unit that only repeats the ingredient is dropped", () => {
		expect(
			formatAmount({ value: 4, unit: "egg yolk", name: "egg-yolks" }, { lens: "original" }),
		).toBe("4")
		expect(formatAmount({ value: 2, unit: "egg", name: "large eggs" }, { lens: "original" })).toBe(
			"2",
		)
		expect(formatAmount({ value: 2, unit: "cans", name: "chickpeas" }, { lens: "original" })).toBe(
			"2 cans",
		)
	})

	test("servings scale the amount before it is read", () => {
		expect(formatAmount({ value: 200, unit: "g" }, { lens: "original", scale: 0.5 })).toBe("100 g")
		expect(formatAmount({ value: 0.75, unit: "cup" }, { lens: "original", scale: 2 })).toBe(
			"1½ cups",
		)
	})
})
