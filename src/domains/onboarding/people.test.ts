// One sentence in, everyone out: names in any case, people only called what they are, and those the
// kitchen knows already.
import { describe, expect, test } from "vitest"
import { readPeople, shortened } from "./people"

const others = (text: string, me?: string, known?: string[]) =>
	readPeople(text, me, known)
		.slice(1)
		.map((person) => person.name)

describe("readPeople", () => {
	test.each([
		["Me and Anna-Lena", ["Anna-Lena"]],
		["Me, José and Élodie", ["José", "Élodie"]],
		["me, josé and anna-lena", ["José", "Anna-Lena"]],
		["Me and Zoë. Zoë’s vegetarian.", ["Zoë"]],
		["me, sam and mia", ["Sam", "Mia"]],
		["Tom", ["Tom"]],
	])("names are read whole, in any case: %s", (text, people) => {
		expect(others(text)).toEqual(people)
	})

	test.each([
		["my husband and our two kids", ["Husband", "Kid 1", "Kid 2"]],
		["My husband and our 2 kids", ["Husband", "Kid 1", "Kid 2"]],
		["my husband Tom and our two girls", ["Tom", "Girl 1", "Girl 2"]],
		["my wife", ["Wife"]],
		["my partner and a baby", ["Partner", "Baby"]],
		["Tom and the kids", ["Tom", "Kid 1", "Kid 2"]],
		["Sam and my son", ["Sam", "Son"]],
		["three flatmates", ["Flatmate 1", "Flatmate 2", "Flatmate 3"]],
		["my mum and her sister", ["Mum", "Sister"]],
		["my mother-in-law", ["Mother-in-law"]],
		["me and one kid", ["Kid"]],
		["my two little boys", ["Boy 1", "Boy 2"]],
	])("nobody named is still somebody who eats: %s", (text, people) => {
		expect(others(text)).toEqual(people)
	})

	test.each([
		["Tom and the kids, Noah and Ida", ["Tom", "Noah", "Ida"]],
		["my husband Tom and two kids: Noah, Ida", ["Tom", "Noah", "Ida"]],
		["Tom, two kids (Noah and Ida)", ["Tom", "Noah", "Ida"]],
		["our daughter Mia and our son called Leo", ["Mia", "Leo"]],
		["Me and Grandma Elena. On Tuesday we eat early. Dad cooks Fridays.", ["Elena", "Dad"]],
		["three kids, Noah and Ida", ["Kid", "Noah", "Ida"]],
	])("a name takes the place of what they are: %s", (text, people) => {
		expect(others(text)).toEqual(people)
	})

	test.each([
		["Me and Ana Popescu", ["Ana Popescu"]],
		[
			"Aleksandra Wiśniewska-Kowalczyk, Đặng Thị Ngọc and Jo",
			["Aleksandra Wiśniewska-Kowalczyk", "Đặng Thị Ngọc", "Jo"],
		],
		["Anna van der Berg and Seán O’Brien", ["Anna van der Berg", "Seán O’Brien"]],
		["Ronald McDonald, John F. Smith", ["Ronald McDonald", "John F. Smith"]],
		["my husband Tom Smith and Grandma Elena Pop", ["Tom Smith", "Elena Pop"]],
		["Ana Popescu\nTom Smith", ["Ana Popescu", "Tom Smith"]],
		["Mia Smith’s brother Leo", ["Mia Smith", "Leo"]],
		["On Tuesday Tom cooks", ["Tom"]],
		["Me Anna Tom", ["Anna", "Tom"]],
	])("a first and a last name are one person: %s", (text, people) => {
		expect(others(text)).toEqual(people)
	})

	test.each([
		// A last name after yours or after Mia's, who sits here: that is seen.
		["Ana Popescu and Tom", ["Ana Popescu", "Tom"]],
		["Ana Popescu. Ana Popescu eats no meat.", ["Ana Popescu"]],
		["Ana Popescu and Ana Ionescu", ["Ana Popescu", "Ana Ionescu"]],
		["Ana, Tom and Ana Smith", ["Tom", "Ana Smith"]],
		["Ana Tom and Ben", ["Ana Tom", "Ben"]],
		["Mia Brown", ["Mia Brown"]],
		["Ana-Maria and Tom", ["Ana-Maria", "Tom"]],
		// No commas: a list, as soon as it holds a name that is known.
		["Ana Tom Leo", ["Tom", "Leo"]],
		["Ben Mia", ["Ben", "Mia"]],
		["Jo Smith Tom", ["Jo Smith", "Tom"]],
		["our two kids Noah Ida", ["Noah", "Ida"]],
		["my parents Jan Smith and Ada Smith", ["Jan Smith", "Ada Smith"]],
		// The kitchen's notes are about Leo and Ada Rose: they keep the names they have there.
		["Leo Brown and Leo Smith", ["Leo", "Brown", "Smith"]],
		["Ada Rose Tom", ["Ada Rose", "Tom"]],
		["Tom Leo", ["Tom", "Leo"]],
	])("nobody is lost to a name that is known: %s", (text, people) => {
		const all = readPeople(text, "Ana", ["Ana", "Mia", "Jo Smith"], ["Leo", "Ada Rose"]).slice(1)
		expect(all.map(({ name }) => name)).toEqual(people)
	})

	test("a long name is cut after a whole word", () => {
		expect(shortened("Aleksandra Wiśniewska-Kowalczyk", 30)).toBe("Aleksandra Wiśniewska")
		expect(shortened("Maximiliana Konstantina van der Berg", 30)).toBe("Maximiliana Konstantina")
		expect(shortened("Ana", 30)).toBe("Ana")
	})

	test("nobody, or no words at all, is just you", () => {
		for (const text of ["", "   ...  ", "Just me", "me"]) expect(others(text)).toEqual([])
		expect(readPeople("")).toEqual([{ name: "You", you: true }])
	})

	test("the same name twice is one person, and your own is you", () => {
		expect(others("Me and Mia. Mia, Mia!")).toEqual(["Mia"])
		expect(readPeople("ana, Tom", "Ana")).toEqual([{ name: "Ana", you: true }, { name: "Tom" }])
	})

	test("people already here are known as they are written", () => {
		const known = ["Anna Maria", "the lodger", "Tom"]
		expect(others("Anna Maria, the lodger and tom", "Ana", known)).toEqual(known)
		expect(others("Anna Maria, Tom and Ida", "Ana", known)).toEqual(["Anna Maria", "Tom", "Ida"])
	})

	test("somebody the kitchen calls Kids or Kid is one person, by that name", () => {
		expect(others("Kids and Tom", "Ana", ["Kids", "Tom"])).toEqual(["Kids", "Tom"])
		expect(others("Kid and Tom", "Ana", ["Kid"])).toEqual(["Kid", "Tom"])
	})
})
