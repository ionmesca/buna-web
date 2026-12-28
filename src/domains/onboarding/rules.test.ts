// The onboarding rules: one sentence in, everyone out (ported from the v5 prototype's readHouse), the
// foods somebody types, and what Buna's own two questions save.
import { describe, expect, test } from "vitest"
import {
	EVERYONE,
	FOODS,
	foodsOnView,
	localDate,
	readPeople,
	toggled,
	toSetUp,
	typedFoods,
} from "./rules"

const names = (text: string) => readPeople(text).map((person) => person.name)

describe("readPeople", () => {
	test.each([
		["Me and Anna-Lena", ["You", "Anna-Lena"]],
		["Me, José and Élodie", ["You", "José", "Élodie"]],
		["me, josé and anna-lena", ["You", "José", "Anna-Lena"]],
		["Me and Zoë. Zoë’s vegetarian.", ["You", "Zoë"]],
	])("names are read whole, accents and hyphens kept: %s", (text, people) => {
		expect(names(text)).toEqual(people)
	})

	test.each([
		["Tom", ["You", "Tom"]],
		["Tom and the kids, Noah and Ida", ["You", "Tom", "Noah", "Ida"]],
		["my husband Tom and our two girls", ["You", "Tom"]],
	])("the way people answer who eats with them: %s", (text, people) => {
		expect(names(text)).toEqual(people)
	})

	test("lower-case lists still name people, so a phone keyboard's typing counts", () => {
		expect(names("me, sam and mia")).toEqual(["You", "Sam", "Mia"])
		expect(readPeople("Just me")).toEqual([{ name: "You", you: true }])
	})

	test("days, pronouns and family titles are not people; a title before a name is that person", () => {
		expect(names("Me and Grandma Elena. On Tuesday we eat early. Dad cooks Fridays.")).toEqual([
			"You",
			"Elena",
			"Dad",
		])
	})

	test("empty or wordless text is just you", () => {
		expect(names("")).toEqual(["You"])
		expect(names("   ...  ")).toEqual(["You"])
	})

	test("the same name twice is one person", () => {
		expect(names("Me and Mia. Mia, Mia!")).toEqual(["You", "Mia"])
	})
})

describe("foods", () => {
	test("typed foods are split at commas, tidied, and never twice", () => {
		expect(typedFoods(" kiwi, raw   celery,, kiwi ")).toEqual(["Kiwi", "Raw celery"])
		expect(typedFoods(" ")).toEqual([])
	})

	test("the chips are the six, then what somebody typed", () => {
		expect(foodsOnView(["Nuts", "Kiwi"])).toEqual([...FOODS, "Kiwi"])
	})

	test("a chip goes on and off", () => {
		expect(toggled(["Nuts"], "Milk")).toEqual(["Nuts", "Milk"])
		expect(toggled(["Nuts", "Milk"], "Nuts")).toEqual(["Milk"])
	})
})

describe("toSetUp", () => {
	test("you become the signed-in person's first name; everyone's foods are on each of them", () => {
		const cantEat = { [EVERYONE]: ["Nuts"], Mia: ["Milk", "Nuts"], You: ["Fish"] }
		expect(toSetUp(readPeople("Sam and Mia"), cantEat, "Ana Pop")).toEqual({
			people: [
				{ name: "Ana", cantEat: ["Nuts", "Fish"] },
				{ name: "Sam", cantEat: ["Nuts"] },
				{ name: "Mia", cantEat: ["Nuts", "Milk"] },
			],
		})
	})

	test("what was said about somebody taken out of the sentence again goes with them", () => {
		expect(toSetUp(readPeople("Sam"), { Mia: ["Milk"] }, "Ana").people).toEqual([
			{ name: "Ana", cantEat: [] },
			{ name: "Sam", cantEat: [] },
		])
	})

	test("your own name typed again is you, not a second person", () => {
		expect(toSetUp(readPeople("Me and Ana"), {}, "Ana").people).toHaveLength(1)
	})

	test("without a name for you, you are written as Me", () => {
		expect(toSetUp(readPeople(""), {}, "").people).toEqual([{ name: "Me", cantEat: [] }])
	})
})

test("today is the person's own, not UTC's", () => {
	expect(localDate(new Date(2026, 9, 4, 23, 30))).toBe("2026-10-04")
	expect(localDate(new Date(2026, 0, 1, 0, 5))).toBe("2026-01-01")
})
