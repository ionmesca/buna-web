// An assumed allergy: asked until it is answered, and never a fact before.
import { expect, test } from "vitest"
import { openQuestions } from "./assumed"
import { tableOf } from "./known"
import { NOTHING_SAID, type Seat, seatsOf } from "./table"

const seat = (name: string, cantEat: string[] = [], you?: true): Seat => ({
	key: name.toLowerCase(),
	name,
	rules: [],
	knows: cantEat,
	cantEat,
	...(you ? { you } : {}),
})
const SEATS = [seat("Ana", [], true), seat("Leo"), seat("Mia", ["Nuts"])]
const asks = (who: string, what: string, can: string[] = [], known = SEATS) =>
	openQuestions([{ who, what }], SEATS, known, can).map((each) => [each.ask, each.seat, each.food])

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
	const cant = (what: string) => openQuestions([{ who: "Leo", what }], SEATS, SEATS, [])[0]?.cant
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

test("somebody taken off the table isn't asked about; a name nobody has counts for everyone", () => {
	expect(asks("Tom", "no milk", [], [...SEATS, seat("Tom")])).toEqual([])
	expect(asks("Grandma", "no milk")).toEqual([["Can Grandma eat milk?", "Everyone", "Milk"]])
})

test("somebody whose name was put right is still who was meant", () => {
	const seats = [{ ...seat("Léo"), card: { key: "c3", name: "Leo", cantEat: [] } }]
	const open = openQuestions([{ who: "Leo", what: "no fish" }], seats, SEATS, [])
	expect(open).toMatchObject([{ ask: "Can Leo eat fish?", seat: "léo" }])
})

test("what the whole household can't eat is no question any more, wherever it is asked", () => {
	const kitchen = { people: SEATS, householdCantEat: ["Fish"], householdRules: [] }
	const seats = seatsOf(NOTHING_SAID, tableOf(kitchen, "Ana"))
	expect(openQuestions([{ who: "Leo", what: "no fish" }], seats, SEATS, [])).toEqual([])
})

test("one assumption in two wordings is one question, and its answer counts for both", () => {
	const both = ["severe peanut allergy", "no peanut", "allergy: Peanuts"].map((what) => ({
		who: "Leo",
		what,
	}))
	const open = (seats = SEATS, can: string[] = []) => openQuestions(both, seats, SEATS, can)
	expect(open().map((each) => each.ask)).toEqual(["Can Leo eat peanut?"])
	expect(open([seat("Leo", ["Peanut"])])).toEqual([])
	expect(open(SEATS, ["leo: no peanut"])).toEqual([])
})

test("words that say more than the food, and other people's, are asked by themselves", () => {
	const asksOf = (...assumed: Array<[string, string]>) =>
		openQuestions(
			assumed.map(([who, what]) => ({ who, what })),
			SEATS,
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
