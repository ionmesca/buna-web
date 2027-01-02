// The foods somebody can't eat: how they are typed and read. Who sits at the table with them: table.test.ts.
import { describe, expect, test } from "vitest"
import { asRule, foodOf } from "@/lib/food-lines"
import { clashText, FOODS, foodsOnView, sharedFoods, toCheck, toggled, typedFoods } from "./rules"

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
		"No allergies that we know of.",
		"no allergies we’re aware of",
		"no known allergies to speak of, thanks",
		"no allergies as far as I know",
	])("%s is an answer, and no food", (text) => {
		expect(typedFoods(text)).toEqual([])
	})

	test.each([
		["no nuts allergy", "Nuts"],
		["no allergies other than nuts", "No allergies other than nuts"],
		["no food allergies but kiwi", "No food allergies but kiwi"],
		["no allergies besides nuts", "No allergies besides nuts"],
		["no known allergies aside from peanuts", "No known allergies aside from peanuts"],
		["no food allergies beyond sesame", "No food allergies beyond sesame"],
		["no allergies although nuts make her ill", "No allergies although nuts make her ill"],
		["no allergies to anything but nuts", "No allergies to anything but nuts"],
		["Nothing with nuts", "Nothing with nuts"],
	])("%s says something", (text, food) => {
		expect(typedFoods(text)).toEqual([food])
	})

	test("what is said along with a food is not one", () => {
		expect(typedFoods("kiwi please, thank you, ever, no eggs ever")).toEqual(["Kiwi", "Eggs"])
		expect(typedFoods("anything with lactose, at all")).toEqual(["Lactose"])
		expect(typedFoods("anything with nuts in it, passion fruit")).toEqual([
			"Anything with nuts in it",
			"Passion fruit",
		])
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
		expect(asRule("No allergies besides nuts")).toBe("No allergies besides nuts")
		expect(foodOf("No allergies besides nuts")).toBeUndefined()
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
