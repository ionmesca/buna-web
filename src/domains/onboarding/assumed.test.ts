// An assumed allergy: asked until it is answered, and never a fact before.
import { expect, test } from "vitest"
import { inParts, openQuestions } from "./assumed"
import type { KitchenPerson } from "./data"
import { seatsOf } from "./table"

const seat = (name: string, cantEat: string[] = [], you?: true): KitchenPerson => ({
	key: name.toLowerCase(),
	name,
	picture: "sheep",
	rules: [],
	cantEat,
	...(you ? { you } : {}),
})
const SEATS = [seat("Ana", [], true), seat("Leo"), seat("Mia", ["Nuts"])]
const asks = (who: string, what: string, can: string[] = []) =>
	openQuestions([{ who, what }], SEATS, can).map((each) => [each.ask, each.seat, each.food])

test.each([
	["Leo", "no shellfish", ["Can Leo eat shellfish?", "leo", "Shellfish"]],
	["ana", "no nuts", ["Can you eat nuts?", "ana", "Nuts"]],
	["Household", "no pork", ["Can everyone eat pork?", "Everyone", "Pork"]],
	["Leo", "vegetarian", ["Is Leo vegetarian?", "leo", "Vegetarian"]],
	["Ana", "vegan", ["Are you vegan?", "ana", "Vegan"]],
	["Leo", "allergy: eggs only baked", ["Leo: eggs only baked?", "leo", "Eggs only baked"]],
])("%s, %s", (who, what, question) => {
	expect(asks(who, what)).toEqual([question])
})

test("which answer means that they can't", () => {
	const cant = (what: string) => openQuestions([{ who: "Leo", what }], SEATS, [])[0]?.cant
	expect(cant("no shellfish")).toBe("no")
	expect(cant("vegetarian")).toBe("yes")
	expect(cant("eggs only baked")).toBe("yes")
})

test("answered, either way, or it is among their foods already", () => {
	expect(asks("Leo", "no shellfish", ["leo: no shellfish"])).toEqual([])
	expect(asks("Mia", "no nuts")).toEqual([])
	// Of one of them only.
	expect(asks("Household", "no nuts")).toHaveLength(1)
})

test("a name nobody here has counts for everyone", () => {
	expect(asks("Grandma", "no milk")).toEqual([["Can Grandma eat milk?", "Everyone", "Milk"]])
})

test("what the whole household can't eat is no question any more, wherever it is asked", () => {
	const seats = seatsOf({ people: SEATS, householdCantEat: ["Fish"] })
	expect(openQuestions([{ who: "Leo", what: "no fish" }], seats, [])).toEqual([])
})

test("one assumption in two wordings is one question, and its answer counts for both", () => {
	const both = ["severe peanut allergy", "no peanut", "allergy: Peanuts"].map((what) => ({
		who: "Leo",
		what,
	}))
	const open = (seats = SEATS, can: string[] = []) => openQuestions(both, seats, can)
	expect(open().map((each) => each.ask)).toEqual(["Can Leo eat peanut?"])
	expect(open([seat("Leo", ["Peanut"])])).toEqual([])
	expect(open(SEATS, ["leo: no peanut"])).toEqual([])
})

test("words that say more than the food, and other people's, are asked by themselves", () => {
	const asksOf = (...assumed: Array<[string, string]>) =>
		openQuestions(
			assumed.map(([who, what]) => ({ who, what })),
			SEATS,
			["leo: no eggs"],
		).map((each) => each.ask)
	expect(asksOf(["Leo", "no eggs"], ["Leo", "eggs only baked"])).toEqual(["Leo: eggs only baked?"])
	expect(asksOf(["Mia", "no milk"], ["Leo", "allergic to milk and fish"])).toEqual([
		"Can Mia eat milk?",
		"Leo: allergic to milk and fish?",
	])
	expect(asksOf(["Leo", "no nuts"], ["Leo", "peanut allergy"])).toHaveLength(2)
})

test("a long answer goes in parts the kitchen takes, and nothing of it is left out", () => {
	expect(inParts("peanut")).toEqual(["peanut"])
	const foods = Array.from({ length: 40 }, (_, index) => `food${index}`)
	for (const between of [",", ", ", " "]) {
		const parts = inParts(foods.join(between))
		expect(parts.length).toBeGreaterThan(1)
		expect(parts.every((part) => part.length <= 200)).toBe(true)
		expect(parts.join(between).split(between)).toEqual(foods)
	}
	const word = "x".repeat(450)
	expect(inParts(word).join("")).toBe(word)
})
