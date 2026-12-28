// Who sits at the table and what is known about them: whatever they are called, and however the pages are
// left and come back to, nothing known or said about them gets lost on the way.
import { describe, expect, test } from "vitest"
import { type Known, rulesForAll, tableOf } from "./known"
import { EVERYONE } from "./rules"
import {
	type Answer,
	added,
	afterSaving,
	NOTHING_SAID,
	namedSo,
	removed,
	renamed,
	seatsOf,
	sitting,
	toSetUp,
	withFoods,
	YOU,
} from "./table"

const person = (key: string, name: string, cantEat: string[] = []): Known => ({
	key,
	name,
	cantEat,
	...(key === "c1" ? { you: true } : {}),
})
const FAMILY = [person("c1", "Ana"), person("c2", "Chris"), person("c3", "Leo", ["Shellfish"])]
const kitchen = (
	people: Known[] = FAMILY,
	householdRules: string[] = [],
	householdCantEat: string[] = [],
) => tableOf({ people, householdRules, householdCantEat }, "Ana")
const NEW = kitchen([person("c1", "Ana")])

const foodsBy = (answer: Partial<Answer>, table = kitchen()) =>
	Object.fromEntries(
		seatsOf({ ...NOTHING_SAID, ...answer }, table).map(({ name, cantEat }) => [name, cantEat]),
	)
const say = (answer: Answer, who: string, after: string[], table = kitchen()) => ({
	...answer,
	cantEat: withFoods(answer, table, who, after),
})
const typing = (names: string, table = kitchen(), answer = NOTHING_SAID) =>
	sitting({ ...answer, names }, table)

describe("everyone, and each of them", () => {
	test("a food for everyone is on each of them, and on somebody who joins later", () => {
		const said = say(NOTHING_SAID, EVERYONE, ["Nuts"])
		expect(foodsBy(said)).toEqual({ Ana: ["Nuts"], Chris: ["Nuts"], Leo: ["Shellfish", "Nuts"] })
		expect(foodsBy(typing("Ida", kitchen(), said)).Ida).toEqual(["Nuts"])
	})

	test("fine for one of them after all: it stays with the others", () => {
		const said = say(say(NOTHING_SAID, EVERYONE, ["Nuts"]), "c2", [])
		expect(foodsBy(said)).toEqual({ Ana: ["Nuts"], Chris: [], Leo: ["Shellfish", "Nuts"] })
	})

	test("tapped on and off for everyone, each has what they had", () => {
		const own = say(NOTHING_SAID, "c2", ["Nuts"])
		for (const food of ["Shellfish", "Nuts"]) {
			const said = say(own, EVERYONE, [food])
			expect(Object.values(foodsBy(said)).every((foods) => foods.includes(food))).toBe(true)
			expect(foodsBy(say(said, EVERYONE, []))).toEqual(foodsBy(own))
		}
	})

	test("off for everyone, where each has it by themselves or the household does", () => {
		const each = ["you", "c2", "c3"].reduce(
			(said, who) => say(said, who, [...(foodsBy(said)[who] ?? []), "Nuts"]),
			NOTHING_SAID,
		)
		expect(foodsBy(say(each, EVERYONE, []))).toMatchObject({ Ana: [], Chris: [] })
		const table = kitchen(FAMILY, [], ["Pork"])
		const off = say(NOTHING_SAID, EVERYONE, [], table)
		expect(foodsBy(off, table)).toEqual({ Ana: [], Chris: [], Leo: ["Shellfish"] })
		expect(foodsBy(say(off, EVERYONE, ["Pork"], table), table)).toEqual(foodsBy({}, table))
	})

	test("a word still being typed counts, and leaves nothing behind when it goes on", () => {
		const leo = say(NOTHING_SAID, "c3", ["Shellfish", "Fish"])
		const word = (...foods: string[]) => ({ ...leo, typed: { who: EVERYONE, foods } })
		expect(foodsBy(word("Fish"))).toEqual({
			Ana: ["Fish"],
			Chris: ["Fish"],
			Leo: ["Shellfish", "Fish"],
		})
		expect(foodsBy(word("Fish sauce")).Leo).toEqual(["Shellfish", "Fish sauce", "Fish"])
		expect(foodsBy(added(word("Fish sauce")))).toEqual(foodsBy(word("Fish sauce")))
	})

	test("a chip, or an answer, leaves the word that is being typed where it is", () => {
		const word = { ...NOTHING_SAID, typed: { who: "c3", foods: ["Kiwi"] } }
		expect(foodsBy(say(word, "c3", ["Shellfish", "Nuts"])).Leo).toEqual([
			"Shellfish",
			"Nuts",
			"Kiwi",
		])
		expect(foodsBy(say(word, "c2", ["Milk"]))).toMatchObject({
			Chris: ["Milk"],
			Leo: ["Shellfish", "Kiwi"],
		})
	})

	test("what the household can't eat goes for somebody new as well", () => {
		const table = kitchen(FAMILY, [], ["Pork"])
		expect(foodsBy(typing("Ida", table), table).Ida).toEqual(["Pork"])
	})
})

describe("who sits here", () => {
	test("nothing said is everyone the kitchen knows, with what it knows", () => {
		expect(foodsBy({})).toEqual({ Ana: [], Chris: [], Leo: ["Shellfish"] })
	})

	test("the sentence adds people, each of them once, and never takes anybody away", () => {
		const said = typing("me, leo and Ida")
		expect(foodsBy(said)).toEqual({ Ana: [], Chris: [], Leo: ["Shellfish"], Ida: [] })
		expect(said).toMatchObject({ names: "", guests: [{ key: "seat-1", name: "Ida" }] })
		expect(foodsBy(typing("Tom and ida", kitchen(), said))).toHaveProperty("Tom")
		expect(typing("Tom and ida", kitchen(), said).guests.map(({ key }) => key)).toEqual([
			"seat-1",
			"seat-2",
		])
	})

	test("Kid 1 and Kid 2 stay when Noah is added, and what they can't eat with them", () => {
		const table = kitchen([person("c1", "Ana"), person("c2", "Kid 1", ["Milk"])])
		expect(foodsBy(typing("Tom, Noah and Ida", table), table)["Kid 1"]).toEqual(["Milk"])
	})

	test("somebody an agent adds in the meantime sits down with their foods, and stays", () => {
		const table = kitchen([...FAMILY, person("c4", "Mia", ["Nuts"])])
		const said = removed(NOTHING_SAID, kitchen(), "c3")
		expect(foodsBy(said, table)).toEqual({ Ana: [], Chris: [], Mia: ["Nuts"] })
		// Nobody but Leo is said to be gone, however late this arrives.
		expect(toSetUp(said, kitchen()).gone).toEqual(["c3"])
	})

	test("who is taken off is gone with what was said, and named again is who they were", () => {
		const said = removed(say(NOTHING_SAID, "c3", ["Shellfish", "Nuts"]), kitchen(), "c3")
		expect(foodsBy(said)).not.toHaveProperty("Leo")
		const back = typing("Leo", kitchen(), said)
		expect(foodsBy(back).Leo).toEqual(["Shellfish"])
		expect(toSetUp(back, kitchen())).toMatchObject({ gone: [], people: [{}, {}, { key: "c3" }] })
		const guest = typing("Ida", kitchen(), said)
		expect(foodsBy(removed(guest, kitchen(), "seat-1"))).not.toHaveProperty("Ida")
	})
})

describe("a name put right", () => {
	const table = kitchen([...FAMILY, person("c4", "Lea", ["Nuts"])])

	test("is the same person, however unlike the names are, with all that was said", () => {
		const said = say(NOTHING_SAID, "c3", ["Shellfish", "Fish"], table)
		const now = renamed(renamed(said, table, "c3", "Lea-Marie"), table, "c4", "Maximilian")
		expect(foodsBy(now, table)).toEqual({
			Ana: [],
			Chris: [],
			"Lea-Marie": ["Shellfish", "Fish"],
			Maximilian: ["Nuts"],
		})
		expect(toSetUp(now, table).people.slice(2)).toEqual([
			{ key: "c3", name: "Lea-Marie", addFoods: ["Fish"], removeFoods: [] },
			{ key: "c4", name: "Maximilian", addFoods: [], removeFoods: [] },
		])
		expect(renamed(now, table, "c3", "Leo").called).toEqual({ c4: "Maximilian" })
	})

	test("holds for somebody new, and for you, whatever an agent calls you by then", () => {
		const guest = say(typing("Tom", NEW), "seat-1", ["Milk"], NEW)
		expect(foodsBy(renamed(guest, NEW, "seat-1", "Thomas"), NEW).Thomas).toEqual(["Milk"])
		const you = say(NOTHING_SAID, YOU, ["Nuts", "Kiwi"], NEW)
		const later = kitchen([person("c1", "Ana Maria")])
		expect(foodsBy(you, later)).toEqual({ "Ana Maria": ["Nuts", "Kiwi"] })
		expect(foodsBy(renamed(you, NEW, YOU, "Annie"), later)).toEqual({ Annie: ["Nuts", "Kiwi"] })
	})

	test("a card an agent writes for somebody new is theirs, and stays theirs under another name", () => {
		const guest = say(typing("Tom", NEW), "seat-1", ["Milk"], NEW)
		const later = kitchen([person("c1", "Ana"), person("c9", "tom", ["Eggs"])])
		expect(foodsBy(guest, later)).toEqual({ Ana: [], Tom: ["Eggs", "Milk"] })
		const now = renamed(guest, later, "seat-1", "Thomas")
		expect(foodsBy(now, later)).toEqual({ Ana: [], Thomas: ["Eggs", "Milk"] })
		expect(toSetUp(now, later).people[1]).toMatchObject({ key: "c9", name: "Thomas" })
	})

	test("two people don't get one name; two that have it by chance both stay in sight", () => {
		const seats = seatsOf(NOTHING_SAID, table)
		expect(namedSo(seats, "c3", " lea ")?.name).toBe("Lea")
		expect(namedSo(seats, "c3", "LEO")).toBeUndefined()
		const noah = renamed(NOTHING_SAID, table, "c3", "Noah")
		const later = kitchen([...FAMILY, person("c5", "Noah", ["Eggs"])])
		expect(seatsOf(noah, later).map(({ name, cantEat }) => [name, ...cantEat])).toEqual([
			["Ana"],
			["Chris"],
			["Noah", "Shellfish"],
			["Noah", "Eggs"],
		])
	})
})

describe("lines about somebody without a card", () => {
	const LINES = [
		"Leo: no shellfish",
		"leo: allergy: eggs only baked",
		"Leo: no known allergies",
		"Ana: vegetarian",
		"Careful with nuts",
	]
	const table = kitchen([person("c1", "Ana")], LINES)

	test("are about them once they sit down, and they don't by themselves", () => {
		expect(foodsBy({}, table)).toEqual({ Ana: ["Vegetarian"] })
		const said = typing("leo", table)
		expect(seatsOf(said, table)[1]).toMatchObject({
			name: "Leo",
			knows: ["Shellfish"],
			cantEat: ["Shellfish"],
			rules: ["Eggs only baked"],
		})
		expect(toSetUp(said, table).people[1]).toEqual({ name: "Leo", addFoods: [], removeFoods: [] })
	})

	test("stand under their name then, and with everyone's rules until then", () => {
		expect(rulesForAll(LINES, [{ name: "Leo" }, { name: "Ana" }])).toEqual(["Careful with nuts"])
		expect(rulesForAll(LINES.slice(0, 1), [{ name: "Ana" }])).toEqual(["Leo: no shellfish"])
	})
})

describe("what is saved", () => {
	test("has you first, and of the foods only what was said", () => {
		const cantEat = { [YOU]: { Fish: true }, c3: { Shellfish: false, Nuts: true } }
		expect(toSetUp({ ...NOTHING_SAID, cantEat }, kitchen())).toEqual({
			people: [
				{ key: "c1", name: "Ana", addFoods: ["Fish"], removeFoods: [] },
				{ key: "c2", name: "Chris", addFoods: [], removeFoods: [] },
				{ key: "c3", name: "Leo", addFoods: ["Nuts"], removeFoods: ["Shellfish"] },
			],
			gone: [],
		})
	})

	test("is said no more, but for what nobody can eat; one of them who can is not forgotten", () => {
		const said = say(typing("Ida"), EVERYONE, ["Nuts", "Milk"])
		expect(afterSaving(say(said, "c3", ["Shellfish", "Milk"]), kitchen())).toEqual({
			...NOTHING_SAID,
			cantEat: { [EVERYONE]: { Milk: true } },
		})
	})
})
