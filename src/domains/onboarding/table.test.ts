// Who sits at the table and what is known about them: said here or not, nothing known gets lost on the way.
import { describe, expect, test } from "vitest"
import { EVERYONE } from "./rules"
import {
	type Answer,
	added,
	type Known,
	knownAs,
	namesSettled,
	rulesForAll,
	seatsOf,
	tableOf,
	toSetUp,
	typedPeople,
	withFoods,
} from "./table"

const NOBODY: Answer = { people: null, knew: [], was: {}, cantEat: {}, typed: null }
const person = (name: string, cantEat: string[] = [], you?: true): Known => ({ name, cantEat, you })
const FAMILY = [person("Ana", [], true), person("Chris"), person("Leo", ["Shellfish"])]
const kitchen = (
	people: Known[] = FAMILY,
	householdRules: string[] = [],
	householdCantEat: string[] = [],
) => tableOf({ people, householdRules, householdCantEat }, "Ana")

const foodsBy = (answer: Partial<Answer>, table = kitchen()) =>
	Object.fromEntries(
		seatsOf({ ...NOBODY, ...answer }, table).map(({ name, cantEat }) => [name, cantEat]),
	)

describe("everyone, and each of them", () => {
	const say = (answer: Answer, who: string, after: string[], table = kitchen()) => ({
		...answer,
		cantEat: withFoods(answer, table, who, after),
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

	test("a chip, or an answer, leaves the word that is being typed where it is", () => {
		const typing = { ...NOBODY, typed: { who: "leo", foods: ["Kiwi"] } }
		expect(foodsBy(say(typing, "leo", ["Shellfish", "Nuts"])).Leo).toEqual([
			"Shellfish",
			"Nuts",
			"Kiwi",
		])
		expect(foodsBy(say(typing, "chris", ["Milk"]))).toMatchObject({
			Chris: ["Milk"],
			Leo: ["Shellfish", "Kiwi"],
		})
	})

	test("what the household can't eat goes for somebody new as well", () => {
		const table = kitchen(FAMILY, [], ["Pork"])
		expect(foodsBy({ people: "Leo and Ida", knew: ["Chris", "Leo"] }, table)).toEqual({
			Ana: ["Pork"],
			Leo: ["Pork", "Shellfish"],
			Ida: ["Pork"],
		})
	})
})

describe("who sits here", () => {
	test("nothing typed is everyone the kitchen knows, with what it knows", () => {
		expect(typedPeople(NOBODY, kitchen())).toBe("Chris and Leo")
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
		const table = kitchen([...FAMILY, person("Mia", ["Nuts"])])
		expect(foodsBy({ people: "Chris", knew: ["Chris", "Leo"] }, table)).toEqual({
			Ana: [],
			Chris: [],
			Mia: ["Nuts"],
		})
	})

	test("your own name typed with the others is you, with your own foods", () => {
		const cantEat = { ana: { Nuts: true } }
		const table = kitchen([person("Ana", [], true)])
		expect(foodsBy({ people: "Ana and Tom", cantEat }, table)).toEqual({ Ana: ["Nuts"], Tom: [] })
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
	const table = kitchen([person("Ana", [], true)], LINES)

	test("are about them once they sit down, and they don't by themselves", () => {
		expect(foodsBy({}, table)).toEqual({ Ana: ["Vegetarian"] })
		expect(typedPeople(NOBODY, table)).toBe("")
		const seats = seatsOf({ ...NOBODY, people: "leo" }, table)
		expect(seats[1]).toMatchObject({ name: "Leo", knows: ["Shellfish"], cantEat: ["Shellfish"] })
		expect(seats[1] && knownAs(table, seats[1])?.rules).toEqual(["Eggs only baked"])
		expect(toSetUp(seats).people[1]).toEqual({ name: "Leo", addFoods: [], removeFoods: [] })
	})

	test("stand under their name then, and with everyone's rules until then", () => {
		expect(rulesForAll(LINES, [{ name: "Leo" }, { name: "Ana" }])).toEqual(["Careful with nuts"])
		expect(rulesForAll(LINES.slice(0, 1), [{ name: "Ana" }])).toEqual(["Leo: no shellfish"])
	})
})

describe("a name put right", () => {
	const KNOWS = [
		person("Ana", [], true),
		person("Leo", ["Shellfish"]),
		person("Kid 1", ["Milk"]),
		person("Kid 2"),
	]
	const retyped = (people: string, said: Partial<Answer> = {}, table = kitchen(KNOWS)) => {
		const was = { ...NOBODY, ...said }
		const now = { ...was, people, knew: ["Leo", "Kid 1", "Kid 2"] }
		const settled = {
			...now,
			...namesSettled(now, table, seatsOf(was, table), seatsOf(now, table)),
		}
		return { ...settled, foods: foodsBy(settled, table), saves: toSetUp(seatsOf(settled, table)) }
	}

	test.each([
		["another accent", "Léo, Kid 1 and Kid 2", { Léo: ["Shellfish"], "Kid 1": ["Milk"] }],
		["the whole name", "Leonard, Kid 1 and Kid 2", { Leonard: ["Shellfish"] }],
		["one letter", "Lea, Kid 1 and Kid 2", { Lea: ["Shellfish"] }],
		["their names at last", "Leo, Noah and Ida", { Noah: ["Milk"], Ida: [] }],
	])("keeps what is known about them: %s", (_name, people, foods) => {
		expect(retyped(people).foods).toMatchObject(foods)
	})

	test("is saved with the name the kitchen knows them by, and what was said here goes along", () => {
		const said = retyped("Léo, Kid 1 and Kid 2", { cantEat: { leo: { Nuts: true } } })
		expect(said.saves.people[1]).toEqual({
			name: "Léo",
			was: "Leo",
			addFoods: ["Nuts"],
			removeFoods: [],
		})
		// And once more, and back again.
		const { was, cantEat } = said
		expect(retyped("Leon, Kid 1 and Kid 2", { ...said, was, cantEat }).saves.people[1]).toEqual({
			name: "Leon",
			was: "Leo",
			addFoods: ["Nuts"],
			removeFoods: [],
		})
	})

	test("put back to what it was, it is the old name again, with all that was said since", () => {
		const said = retyped("Léo, Kid 1 and Kid 2", { cantEat: { leo: { Nuts: true } } })
		expect(retyped("Leo, Kid 1 and Kid 2", said).saves.people[1]).toEqual({
			name: "Leo",
			addFoods: ["Nuts"],
			removeFoods: [],
		})
	})

	test("somebody who left, somebody new, and somebody the notes know are not mixed up", () => {
		expect(retyped("Kid 1 and Kid 2").foods).not.toHaveProperty("Leo")
		expect(retyped("Leo, Kid 1, Kid 2 and Tom").foods).toMatchObject({
			Leo: ["Shellfish"],
			Tom: [],
		})
		const table = kitchen(KNOWS, ["Lea: no nuts"])
		const swapped = retyped("Lea, Kid 1 and Kid 2", {}, table)
		expect(swapped.foods).toMatchObject({ Lea: ["Nuts"] })
		expect(swapped.was).toEqual({})
	})
})

test("what is saved has you first, and of the foods only what was said", () => {
	const cantEat = { ana: { Fish: true }, leo: { Shellfish: false, Nuts: true } }
	expect(toSetUp(seatsOf({ ...NOBODY, cantEat }, kitchen()))).toEqual({
		people: [
			{ name: "Ana", addFoods: ["Fish"], removeFoods: [] },
			{ name: "Chris", addFoods: [], removeFoods: [] },
			{ name: "Leo", addFoods: ["Nuts"], removeFoods: ["Shellfish"] },
		],
	})
})
