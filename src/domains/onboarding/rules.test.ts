// The foods somebody can't eat: how they are typed and read, and what is said on top of what the kitchen
// knows. Who sits at the table with them: table.test.ts.
import { describe, expect, test } from "vitest"
import { asRule, foodOf } from "@/lib/food-lines"
import {
	clashText,
	FOODS,
	foodsNow,
	foodsOnView,
	localDate,
	saying,
	sharedFoods,
	toCheck,
	toggled,
	typedFoods,
} from "./rules"

describe("foods", () => {
	test("typed foods are split, tidied, written as the kitchen writes them, and never twice", () => {
		expect(typedFoods(" kiwi, raw   Celery,; Kiwi ")).toEqual(["Kiwi", "Raw celery"])
		expect(typedFoods("no mushrooms, allergic to sesame, peanut allergy, can't eat milk")).toEqual([
			"Mushrooms",
			"Sesame",
			"Peanut",
			"Milk",
		])
		expect(typedFoods("eggs only baked, nuts (severe)")).toEqual([
			"Eggs only baked",
			"Nuts (severe)",
		])
		expect(typedFoods(" ")).toEqual([])
	})

	test.each([
		"None, no allergies, nothing",
		"no food allergies",
		"No known food allergies",
		"no nut allergy",
		"no allergies at all",
		"none of us",
	])("%s is an answer, and no food", (text) => {
		expect(typedFoods(text)).toEqual([])
	})

	test.each([
		["no nuts allergy", "Nuts"],
		["no allergies other than nuts", "No allergies other than nuts"],
		["no food allergies but kiwi", "No food allergies but kiwi"],
		["Nothing with nuts", "Nothing with nuts"],
	])("%s says something", (text, food) => {
		expect(typedFoods(text)).toEqual([food])
	})

	test("a food, a diet and somebody's own words read the way they are meant, there and back", () => {
		for (const [food, line] of [
			["Nuts", "No nuts"],
			["Vegetarian", "Vegetarian"],
		] as const) {
			expect(asRule(food)).toBe(line)
			expect(foodOf(line)).toBe(food)
		}
		expect(asRule("Eggs only baked")).toBe("Eggs only baked")
		expect(asRule("Reacts to everything")).toBe("Reacts to everything")
		expect(foodOf("No nuts unless cooked")).toBeUndefined()
	})

	test("the chips are the six, then what somebody typed", () => {
		expect(foodsOnView(["Nuts", "Kiwi"])).toEqual([...FOODS, "Kiwi"])
	})

	test("a chip goes on and off", () => {
		expect(toggled(["Nuts"], "Milk")).toEqual(["Nuts", "Milk"])
		expect(toggled(["Nuts", "Milk"], "Nuts")).toEqual(["Milk"])
	})

	test("what a person has to check reads as it stands on the page, once, and not when it is gone", () => {
		const kitchen = {
			people: [
				{ cantEat: ["Bread"], rules: ["Eggs only baked"] },
				{ cantEat: [], rules: ["Eggs only baked"] },
			],
			householdCantEat: [],
			householdRules: ["Careful with nuts", "Grandma: no kiwi unless cooked", "Tom: no offal"],
		}
		const rule = (who: string, what: string) => ({ who, what })
		const notLookedFor = [
			rule("Sam", "Bread"),
			rule("Sam", "Eggs only baked"),
			rule("Mia", "Eggs only baked"),
			rule("Grandma", "no kiwi unless cooked"),
			rule("Tom", "Offal"),
			rule("Mia", "Taken away a moment ago"),
		]
		expect(toCheck({ ...kitchen, notLookedFor })).toEqual([
			"Bread",
			"Eggs only baked",
			"Grandma: no kiwi unless cooked",
			"Tom: no offal",
		])
	})

	test("what was said goes on top of what is known, also of what is learned later", () => {
		const said = saying({}, ["Nuts"], ["Nuts"], ["Milk"])
		expect(said).toEqual({ Nuts: false, Milk: true })
		expect(foodsNow(["Nuts"], said)).toEqual(["Milk"])
		expect(foodsNow(["Nuts", "Shellfish"], said)).toEqual(["Shellfish", "Milk"])
		expect(foodsNow(["Nuts"], undefined)).toEqual(["Nuts"])
	})

	test("a chip tapped twice says nothing, so what an agent adds later still counts", () => {
		const twice = saying(saying({}, [], [], ["Nuts"]), [], ["Nuts"], [])
		expect(twice).toEqual({})
		expect(saying(saying({}, ["Nuts"], ["Nuts"], []), ["Nuts"], [], ["Nuts"])).toEqual({})
	})
})

test("what all of them can't eat is what everyone can't", () => {
	expect(sharedFoods([{ cantEat: ["Nuts", "Milk"] }, { cantEat: ["Milk"] }])).toEqual(["Milk"])
	expect(sharedFoods([{ cantEat: ["Nuts"] }, {}])).toEqual([])
	expect(sharedFoods([])).toEqual([])
})

test("who can't eat a dish, each once, and nobody's name for everyone", () => {
	const clash = (allergy: string, person?: string) => ({ person, allergy })
	expect(
		clashText([clash("Fish", "Leo"), clash("nuts"), clash("milk", "Leo"), clash("fish", "Leo")]),
	).toBe("Leo: fish, milk\u00a0· Allergy: nuts")
})

test("today is the person's own, not UTC's", () => {
	expect(localDate(new Date(2026, 9, 4, 23, 30))).toBe("2026-10-04")
	expect(localDate(new Date(2026, 0, 1, 0, 5))).toBe("2026-01-01")
})
