// Who sits at the table and what each of them can't eat: whom a sentence adds, what a tap for everyone says
// about each of them, and what the page shows while a change is on its way to the kitchen.
import { describe, expect, test } from "vitest"
import type { Kitchen, KitchenPerson } from "./data"
import { type Change, withChanges, YOU } from "./people-changes"
import {
	foodChange,
	forEveryone,
	forJoiners,
	type Given,
	holdersOf,
	joining,
	keepsTo,
	namedSo,
	personOf,
	saidApart,
	seatsOf,
} from "./table"

const person = (key: string, name: string, cantEat: string[] = []): KitchenPerson => ({
	key,
	name,
	cantEat,
	picture: "sheep",
	rules: [],
	...(key === "c1" || key === YOU ? { you: true } : {}),
})
const FAMILY = [person("c1", "Ana"), person("c2", "Chris"), person("c3", "Leo", ["Shellfish"])]
const kitchen = (more: Partial<Kitchen> = {}): Kitchen => ({
	state: "started",
	by: null,
	people: FAMILY,
	householdCantEat: [],
	householdRules: [],
	likes: [],
	dislikes: [],
	guesses: [],
	notLookedFor: [],
	assumedAllergies: [],
	...more,
})
const foodsBy = (now: Kitchen) =>
	Object.fromEntries(seatsOf(now).map(({ name, cantEat }) => [name, cantEat]))

describe("whom the sentence adds", () => {
	test("those who don't sit here yet, each of them once", () => {
		expect(joining("me, leo and Ida, ida and Tom", kitchen())).toEqual(["Ida", "Tom"])
		expect(joining("", kitchen())).toEqual([])
	})

	test("Kid 1 is no third kid, and Noah is nobody who sits here", () => {
		const people = [person("c1", "Ana"), person("c2", "Kid 1", ["Milk"])]
		expect(joining("Tom and Noah", kitchen({ people }))).toEqual(["Tom", "Noah"])
	})

	test("whoever the notes know without a card, by the name they have there", () => {
		const householdRules = ["Grandma Elena: no offal", "Careful with nuts"]
		expect(joining("grandma elena and Tom", kitchen({ householdRules }))).toEqual([
			"Grandma Elena",
			"Tom",
		])
	})

	test("somebody with your old name is somebody else, once you are called something else", () => {
		const people = [person("c1", "Maria"), person("c2", "Tom")]
		expect(joining("Ana and Tom", kitchen({ people }))).toEqual(["Ana"])
	})

	test("two long names that differ stay two people", () => {
		const names = "Aleksandra Wiśniewska-Kowalczyk and Aleksandra Wiśniewska-Jabłońska"
		expect(joining(names, kitchen())).toEqual([
			"Aleksandra Wiśniewska",
			"Aleksandra Wiśniewska-Jabłońsk",
		])
	})

	test("no name is longer than a name can be, and two that end up the same are one", () => {
		const long = "Maximiliana-Alexandra-Theodora-"
		expect(joining(`${long}Ida, ${long}Eva and Tom`, kitchen())).toEqual([
			"Maximiliana-Alexandra-Theodora",
			"Tom",
		])
	})
})

test("two people don't get one name, and the signed-in person is found by either key", () => {
	expect(namedSo(FAMILY, "c1", " leo ")?.key).toBe("c3")
	expect(namedSo(FAMILY, "c3", "LEO")).toBeUndefined()
	// The page opened before they were written down still means them.
	expect(personOf(FAMILY, YOU)?.key).toBe("c1")
	expect(personOf(FAMILY, "c3")?.name).toBe("Leo")
	expect(personOf(FAMILY, undefined)).toBeUndefined()
})

describe("a food for everyone", () => {
	/** Taps, one after the other, each saved before the next. */
	function tapping(start = kitchen()) {
		let now = start
		let given: Given = {}
		return {
			everyone(foods: string[]) {
				const said = forEveryone(seatsOf(now), given, foods)
				given = said.given
				now = withChanges(now, said.changes)
				return foodsBy(now)
			},
			one(key: string, foods: string[]) {
				const seat = personOf(seatsOf(now), key)
				const change = seat && foodChange(seat.cantEat, foods)
				if (!change) throw new Error("Nothing was said")
				given = saidApart(given, seat, change)
				now = withChanges(now, [{ key, now: change }])
				return foodsBy(now)
			},
			knows(change: (before: Kitchen) => Kitchen) {
				now = change(now)
			},
		}
	}

	test("is said about each who doesn't have it, and taken back from nobody else", () => {
		const { everyone } = tapping()
		expect(everyone(["Shellfish"])).toEqual({
			Ana: ["Shellfish"],
			Chris: ["Shellfish"],
			Leo: ["Shellfish"],
		})
		expect(everyone([])).toEqual({ Ana: [], Chris: [], Leo: ["Shellfish"] })
	})

	test("fine for one of them, on and off for everyone again: each has what they had", () => {
		const { everyone, one } = tapping()
		everyone(["Nuts"])
		expect(one("c2", [])).toEqual({ Ana: ["Nuts"], Chris: [], Leo: ["Shellfish", "Nuts"] })
		expect(everyone(["Nuts"])).toMatchObject({ Chris: ["Nuts"] })
		expect(everyone([])).toEqual({ Ana: ["Nuts"], Chris: [], Leo: ["Shellfish", "Nuts"] })
	})

	test("what was said about one of them alone stays theirs; other foods don't count for that", () => {
		const { everyone, one } = tapping()
		everyone(["Nuts"])
		one("c1", ["Nuts", "Milk"])
		expect(everyone([])).toEqual({ Ana: ["Milk"], Chris: [], Leo: ["Shellfish"] })
		everyone(["Nuts"])
		one("c1", ["Milk"])
		one("c1", ["Milk", "Nuts"])
		expect(everyone([])).toEqual({ Ana: ["Milk", "Nuts"], Chris: [], Leo: ["Shellfish"] })
	})

	test("one in their own words: whoever had it before was given nothing, and keeps it", () => {
		const rule = "Raw onion or coriander"
		const [ana, chris, leo] = FAMILY.map((each) => ({
			...each,
			rules: each.name === "Leo" ? [rule] : [],
		}))
		if (!ana || !chris || !leo) throw new Error("Nobody sits here")
		const { changes, given } = forEveryone([ana, chris, leo], {}, [rule])
		expect(changes.map(({ now }) => now)).toEqual([{ addFoods: [rule] }, { addFoods: [rule] }])
		const all = [ana, chris, leo].map((each) => ({ ...each, rules: [rule] }))
		expect(holdersOf(all, given, rule).map(({ name }) => name)).toEqual(["Ana", "Chris"])
		// Said once more, nobody is given anything, and it is still known who was.
		expect(forEveryone(all, given, [rule])).toEqual({ changes: [], given })
		expect(holdersOf(all, {}, rule)).toHaveLength(3)
	})

	test("nobody put it there from here: off for everyone is off for everyone", () => {
		const people = FAMILY.map((each) => ({ ...each, cantEat: ["Nuts"] }))
		expect(tapping(kitchen({ people })).everyone([])).toEqual({ Ana: [], Chris: [], Leo: [] })
		const pork = kitchen({ householdCantEat: ["Pork"] })
		expect(tapping(pork).everyone([])).toEqual({ Ana: [], Chris: [], Leo: ["Shellfish"] })
	})

	test("is remembered of the signed-in person by whichever key they had", () => {
		const you = person(YOU, "Ana")
		const { everyone, knows } = tapping(kitchen({ people: [you, person("c2", "Chris")] }))
		everyone(["Nuts"])
		knows((now) => ({
			...now,
			people: now.people.map((each) => (each.you ? { ...each, key: "c1" } : each)),
		}))
		expect(everyone([])).toEqual({ Ana: [], Chris: [] })
	})

	test("whoever joins has all of it, in their own words, too, until it isn't everyone's", () => {
		const rule = "Eggs only baked"
		const seats = [person(YOU, "Ana", ["Nuts"]), person("c2", "Chris", ["Nuts"])]
		const all = seats.map((seat) => ({ ...seat, rules: [rule] }))
		const given: Given = { Nuts: [YOU, "c2"], [rule.toLowerCase()]: [YOU, "c2"] }
		expect(forJoiners(all, given, ["Zoe"]).said).toEqual({ addFoods: ["Nuts", "eggs only baked"] })
		const [ana, chris] = all
		if (!ana || !chris) throw new Error("Nobody sits here")
		expect(forJoiners([ana, { ...chris, rules: [] }], given, ["Zoe"]).said).toEqual({
			addFoods: ["Nuts"],
		})
		expect(forJoiners(all, {}, ["Zoe"]).said).toEqual({})
	})

	test("somebody who joins later wasn't meant", () => {
		const { everyone, knows } = tapping()
		everyone(["Nuts"])
		knows((now) => ({ ...now, people: [...now.people, person("c4", "Mia", ["Nuts"])] }))
		expect(everyone([])).toMatchObject({ Ana: [], Mia: ["Nuts"] })
	})
})

describe("while it is on its way", () => {
	const saying = (start: Kitchen, ...changes: Change[]) => withChanges(start, changes)

	test("one after the other, and twice is once", () => {
		const nuts: Change = { key: "c2", now: { addFoods: ["Nuts"] } }
		const off: Change = { key: "c2", now: { removeFoods: ["Nuts"] } }
		expect(foodsBy(saying(kitchen(), nuts, nuts)).Chris).toEqual(["Nuts"])
		expect(foodsBy(saying(kitchen(), nuts, off)).Chris).toEqual([])
	})

	test("what nobody could eat stays with the others, as the kitchen will have it", () => {
		const start = kitchen({ householdCantEat: ["Pork"] })
		const now = saying(start, { key: "c2", now: { removeFoods: ["Pork"] } })
		expect(foodsBy(now)).toEqual({ Ana: ["Pork"], Chris: [], Leo: ["Shellfish", "Pork"] })
	})

	test("a new name takes along what was only assumed; whoever leaves takes it with them", () => {
		const start = kitchen({ assumedAllergies: [{ who: "leo", what: "no fish" }] })
		const called = saying(start, { key: "c3", now: { name: "Maximilian" } })
		expect(called.assumedAllergies).toEqual([{ who: "Maximilian", what: "no fish" }])
		expect(foodsBy(called).Maximilian).toEqual(["Shellfish"])
		const gone = saying(start, { key: "c3", now: null })
		expect(gone).toMatchObject({ people: [{ name: "Ana" }, { name: "Chris" }] })
		expect(gone.assumedAllergies).toEqual([])
	})

	test("said about you before you were written down, it is still about you", () => {
		const now = saying(kitchen(), { key: YOU, now: { addFoods: ["Milk"], removeRules: ["None"] } })
		expect(foodsBy(now).Ana).toEqual(["Milk"])
		// About somebody who is gone it says nothing.
		expect(saying(kitchen(), { key: "c9", now: { name: "Ida" } })).toEqual(kitchen())
	})
})

test("dinners keep to other things once somebody can't eat something else, whoever that is", () => {
	const text = keepsTo(kitchen())
	expect(keepsTo(kitchen({ people: [...FAMILY].reverse() }))).toBe(text)
	const asked = kitchen({ assumedAllergies: [{ who: "Ana", what: "no shellfish" }] })
	expect(keepsTo(asked)).toBe(text)
	for (const more of [
		{ householdCantEat: ["Pork"] },
		{ householdRules: ["Grandma: no offal"] },
		{ assumedAllergies: [{ who: "Leo", what: "no fish" }] },
		{ people: FAMILY.slice(0, 2) },
	])
		expect(keepsTo(kitchen(more))).not.toBe(text)
})
