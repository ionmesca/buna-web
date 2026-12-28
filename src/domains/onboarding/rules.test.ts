// The foods somebody can't eat: what the kitchen knows, what is said on top of it about one person or
// about everyone, and what Buna's own two questions save. Nothing known may get lost on the way.
import { describe, expect, test } from "vitest"
import {
	type Answer,
	added,
	EVERYONE,
	FOODS,
	foodsNow,
	foodsOnView,
	localDate,
	saying,
	seatsOf,
	sharedFoods,
	toCheck,
	toggled,
	toSetUp,
	typedFoods,
	typedPeople,
	withFoods,
} from "./rules"

const NOBODY: Answer = { people: null, knew: [], cantEat: {}, typed: null }
const person = (name: string, cantEat: string[] = [], you?: true) => ({ name, cantEat, you })
const FAMILY = [person("Ana", [], true), person("Chris"), person("Leo", ["Shellfish"])]

const foodsBy = (answer: Partial<Answer>, known = FAMILY) =>
	Object.fromEntries(
		seatsOf({ ...NOBODY, ...answer }, known, "Ana").map(({ name, cantEat }) => [name, cantEat]),
	)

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
		expect(typedFoods("None, no allergies, nothing")).toEqual([])
		expect(typedFoods(" ")).toEqual([])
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
			householdRules: ["Careful with nuts", "Grandma: no kiwi unless cooked"],
		}
		const rule = (who: string, what: string) => ({ who, what })
		const notLookedFor = [
			rule("Sam", "Bread"),
			rule("Sam", "Eggs only baked"),
			rule("Mia", "Eggs only baked"),
			rule("Grandma", "no kiwi unless cooked"),
			rule("Mia", "Taken away a moment ago"),
		]
		expect(toCheck({ ...kitchen, notLookedFor })).toEqual([
			"Bread",
			"Eggs only baked",
			"Grandma: no kiwi unless cooked",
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

describe("everyone, and each of them", () => {
	const say = (answer: Answer, who: string, after: string[]) => ({
		...answer,
		cantEat: withFoods(answer, FAMILY, "Ana", who, after),
	})

	test("a food for everyone is on each of them, and on somebody who joins later", () => {
		const said = say(NOBODY, EVERYONE, ["Nuts"])
		expect(foodsBy(said)).toEqual({ Ana: ["Nuts"], Chris: ["Nuts"], Leo: ["Shellfish", "Nuts"] })
		expect(foodsBy({ ...said, people: "Ida", knew: ["Chris", "Leo"] }).Ida).toEqual(["Nuts"])
	})

	test("fine for one of them after all: it stays with the others", () => {
		const said = say(say(NOBODY, EVERYONE, ["Nuts"]), "chris", [])
		expect(foodsBy(said)).toEqual({ Ana: ["Nuts"], Chris: [], Leo: ["Shellfish", "Nuts"] })
	})

	test("tapped on and off for everyone, each keeps what is known about them", () => {
		const said = say(say(NOBODY, EVERYONE, ["Shellfish"]), EVERYONE, [])
		expect(foodsBy(said)).toEqual({ Ana: [], Chris: [], Leo: [] })
		expect(foodsBy(say(say(NOBODY, EVERYONE, ["Nuts"]), EVERYONE, []))).toEqual(foodsBy({}))
	})

	test("a word still being typed counts, and leaves nothing behind when it goes on", () => {
		const leo = say(NOBODY, "leo", ["Shellfish", "Fish"])
		const typing = (...foods: string[]) => ({ ...leo, typed: { who: EVERYONE, foods } })
		expect(foodsBy(typing("Fish"))).toEqual({
			Ana: ["Fish"],
			Chris: ["Fish"],
			Leo: ["Shellfish", "Fish"],
		})
		expect(foodsBy(typing("Fish sauce")).Leo).toEqual(["Shellfish", "Fish sauce", "Fish"])
		expect(foodsBy(added(typing("Fish sauce")))).toEqual(foodsBy(typing("Fish sauce")))
	})

	test("what all of them can't eat is what everyone can't", () => {
		expect(sharedFoods([{ cantEat: ["Nuts", "Milk"] }, { cantEat: ["Milk"] }])).toEqual(["Milk"])
		expect(sharedFoods([{ cantEat: ["Nuts"] }, {}])).toEqual([])
		expect(sharedFoods([])).toEqual([])
	})
})

describe("seatsOf", () => {
	test("nothing typed is everyone the kitchen knows, with what it knows", () => {
		expect(typedPeople(NOBODY, FAMILY)).toBe("Chris and Leo")
		expect(foodsBy({})).toEqual({ Ana: [], Chris: [], Leo: ["Shellfish"] })
	})

	test("typing on keeps what is known about those still named; the others go", () => {
		const knew = ["Chris", "Leo"]
		expect(foodsBy({ people: "leo and Ida", knew })).toEqual({
			Ana: [],
			Leo: ["Shellfish"],
			Ida: [],
		})
	})

	test("somebody an agent added in the meantime stays, with their foods", () => {
		const known = [...FAMILY, person("Mia", ["Nuts"])]
		expect(foodsBy({ people: "Chris", knew: ["Chris", "Leo"] }, known)).toEqual({
			Ana: [],
			Chris: [],
			Mia: ["Nuts"],
		})
	})

	test("your own name typed with the others is you, with your own foods", () => {
		const cantEat = { ana: { Nuts: true } }
		expect(foodsBy({ people: "Ana and Tom", cantEat }, [person("Ana", [], true)])).toEqual({
			Ana: ["Nuts"],
			Tom: [],
		})
	})
})

test("what is saved has you first, and what each can't eat, nothing included", () => {
	const seats = seatsOf({ ...NOBODY, cantEat: { ana: { Fish: true } } }, FAMILY, "Ana")
	expect(toSetUp(seats)).toEqual({
		people: [
			{ name: "Ana", cantEat: ["Fish"] },
			{ name: "Chris", cantEat: [] },
			{ name: "Leo", cantEat: ["Shellfish"] },
		],
	})
})

test("today is the person's own, not UTC's", () => {
	expect(localDate(new Date(2026, 9, 4, 23, 30))).toBe("2026-10-04")
	expect(localDate(new Date(2026, 0, 1, 0, 5))).toBe("2026-01-01")
})
