// The onboarding rules: one sentence in, the table out (ported from the v5 prototype's readHouse),
// the title it earns, the people lines Buna remembers, and the first plan's window and next move.
import { describe, expect, test } from "vitest"
import {
	firstPlanWindow,
	nextPlanMove,
	peopleDocAppend,
	readHouse,
	tableTitle,
	toSetUpInput,
} from "./rules"

describe("readHouse", () => {
	test.each([
		["Me and Anna-Lena", ["You", "Anna-Lena"]],
		["Me, José and Élodie", ["You", "José", "Élodie"]],
		["me, josé and anna-lena", ["You", "José", "Anna-Lena"]],
		["Me and Zoë. Zoë’s vegetarian.", ["You", "Zoë"]],
	])("names are read whole, accents and hyphens kept: %s", (text, names) => {
		expect(readHouse(text).people.map((person) => person.name)).toEqual(names)
	})

	test("a note finds an accented name", () => {
		expect(readHouse("Me and José. José’s late on Fridays.").people[1]).toEqual({
			name: "José",
			note: "Late on Fridays",
		})
	})

	test("the prototype's sample: four at the table, Sam's note kept", () => {
		const house = readHouse("Me, Sam, Mia and Leo. Sam’s late on Thursdays.")
		expect(house.people).toEqual([
			{ name: "You", you: true },
			{ name: "Sam", note: "Late on Thursdays" },
			{ name: "Mia" },
			{ name: "Leo" },
		])
	})

	test("lower-case lists still name people, so a phone keyboard's typing counts", () => {
		expect(readHouse("me, sam and mia").people.map((p) => p.name)).toEqual(["You", "Sam", "Mia"])
		expect(readHouse("Just me").people).toEqual([{ name: "You", you: true }])
	})

	test("days, pronouns and family titles are not people; a title before a name is that person", () => {
		const house = readHouse("Me and Grandma Elena. On Tuesday we eat early. Dad cooks Fridays.")
		expect(house.people.map((p) => p.name)).toEqual(["You", "Elena", "Dad"])
	})

	test("a note goes to the one person its sentence names, and never to two", () => {
		const house = readHouse("Me, Ana and Chris. Ana is vegetarian. Chris and Ana share lunch.")
		expect(house.people).toEqual([
			{ name: "You", you: true },
			{ name: "Ana", note: "Vegetarian" },
			{ name: "Chris" },
		])
	})

	test("empty or wordless text is just you", () => {
		expect(readHouse("").people).toEqual([{ name: "You", you: true }])
		expect(readHouse("   ...  ").people).toEqual([{ name: "You", you: true }])
	})

	test("the same name twice is one person", () => {
		expect(readHouse("Me and Mia. Mia, Mia!").people.map((p) => p.name)).toEqual(["You", "Mia"])
	})
})

test("the title counts the table in words and never ends in a period", () => {
	expect(tableTitle(1)).toBe("Cooking for one")
	expect(tableTitle(4)).toBe("Cooking for four")
	expect(tableTitle(12)).toBe("Cooking for 12")
})

describe("toSetUpInput", () => {
	test("you become the signed-in person's first name, and everyone else keeps theirs", () => {
		const house = readHouse("Me, Sam and Mia. Sam’s late on Thursdays.")
		expect(toSetUpInput(house, "Ana Pop", [{ item: "Peanuts", who: "Mia" }])).toEqual({
			people: [{ name: "Ana" }, { name: "Sam", note: "Late on Thursdays" }, { name: "Mia" }],
			keepOff: [{ item: "Peanuts", who: "Mia" }],
		})
	})

	test("a per-person pick for you is written under your name", () => {
		const house = readHouse("Just me")
		expect(toSetUpInput(house, "Ana", [{ item: "Sesame", who: "You" }]).keepOff).toEqual([
			{ item: "Sesame", who: "Ana" },
		])
	})

	test("your own name typed again is you, not a second person", () => {
		const house = readHouse("Me and Ana")
		expect(toSetUpInput(house, "Ana", []).people).toEqual([{ name: "Ana" }])
	})

	test("without a name for you, you are written as Me", () => {
		expect(toSetUpInput(readHouse("Just me"), "", []).people).toEqual([{ name: "Me" }])
	})
})

describe("peopleDocAppend", () => {
	test("one section per new person, with their note under it", () => {
		expect(peopleDocAppend("", [{ name: "Ana" }, { name: "Sam", note: "Late on Thursdays" }])).toBe(
			"## Ana\n\n## Sam\nLate on Thursdays",
		)
	})

	test("people the doc already has are left alone; nothing new is null", () => {
		const doc = "## Ana\nLikes: soup"
		expect(peopleDocAppend(doc, [{ name: "Ana" }, { name: "Mia" }])).toBe("## Mia")
		expect(peopleDocAppend(doc, [{ name: "ana" }])).toBeNull()
	})
})

describe("firstPlanWindow", () => {
	test("three days from the person's own today, in their calendar", () => {
		// 23:30 on 4 October in Bucharest is still 4 October there (20:30 UTC).
		const late = new Date(2026, 9, 4, 23, 30)
		expect(firstPlanWindow(late)).toEqual({ fromDate: "2026-10-04", days: 3 })
	})
})

describe("nextPlanMove", () => {
	const sources = { householdRecipes: 0, catalogDinners: 0, webSearch: false }

	test("nothing to plan from: bring recipes", () => {
		expect(nextPlanMove({ sources, turn: null, asked: false })).toEqual({ kind: "bring" })
	})

	test("recipes somewhere and no turn asked yet: ask for cards", () => {
		expect(
			nextPlanMove({ sources: { ...sources, catalogDinners: 12 }, turn: null, asked: false }),
		).toEqual({ kind: "suggest" })
		expect(
			nextPlanMove({ sources: { ...sources, householdRecipes: 2 }, turn: null, asked: false }),
		).toEqual({ kind: "suggest" })
	})

	test("cards came back: show them", () => {
		const turn = { runId: "r1", cards: [{ id: "c1" }] }
		expect(nextPlanMove({ sources, turn, asked: true })).toEqual({ kind: "cards" })
	})

	test("asked, and no card fits what the table keeps off: say so and offer recipes", () => {
		const turn = { runId: "r1", cards: [] }
		expect(nextPlanMove({ sources: { ...sources, catalogDinners: 4 }, turn, asked: true })).toEqual(
			{ kind: "none_fit" },
		)
	})

	test("an empty turn from before this visit is not an answer; ask again once there are recipes", () => {
		const turn = { runId: "r0", cards: [] }
		expect(
			nextPlanMove({ sources: { ...sources, householdRecipes: 3 }, turn, asked: false }),
		).toEqual({ kind: "suggest" })
		expect(nextPlanMove({ sources, turn, asked: false })).toEqual({ kind: "bring" })
	})
})
