// What a cup, a stick or a pack weighs, in the list, in a step's words and in the units choice
// (docs/decisions/2027-01-02-what-a-cup-weighs.md). A wrong weight is worse than a cup, so the
// words only say grams when the food is surely the step's own ingredient.
import { expect, test } from "vitest"
import { type Amount, formatAmount, stepWords, writtenIn } from "./index"

const cup = (name: string, grams?: number, value = 1, unit = "cup"): Amount => ({
	value,
	unit,
	name,
	...(grams ? { weight: { grams } } : {}),
})
const sugar = cup("sugar", 200)
const powdered = cup("powdered-sugar", 113)
const brown = cup("Brown sugar", 213)
const flour = cup("All-purpose flour", 240, 2, "cups")
const almond = cup("Almond flour", 96)
const butter = cup("Unsalted butter", 227)
const peanut = cup("Peanut butter", 135, 0.5)

test.each<[string, Amount[], string]>([
	["Beat ½ cup butter with ½ cup peanut butter.", [butter, peanut], "114 g, 135 g"],
	["Beat 1 cup sugar and 1 cup powdered sugar.", [sugar, powdered], "200 g, 113 g"],
	["Beat 1 cup sugar and 1 cup powdered sugar.", [powdered, sugar], "200 g, 113 g"],
	["Mix 2 cups flour and 1 cup almond flour.", [flour, almond], "240 g, 96 g"],
	[
		"Beat 1 cup sour cream, 1 cup heavy cream.",
		[cup("Sour cream", 227), cup("Heavy cream")],
		"227 g, 240 ml",
	],
	[
		"Beat 1 cup sour cream, 1 cup heavy cream.",
		[cup("Heavy cream"), cup("Sour cream", 227)],
		"227 g, 240 ml",
	],
	["Whisk in ½ cup powdered sugar.", [brown], "½ cup"],
	["Fold in 1 cup of the cooked rice.", [cup("Rice", 185)], "1 cup"],
	["Add ½ cup of the remaining flour.", [flour], "60 g"],
	["Add ½ cup of the sugar.", [cup("Granulated sugar", 200), powdered], "100 g"],
	["Add ½ cup of the sugar.", [brown, powdered], "½ cup"],
	["Melt ½ cup chocolate.", [cup("White chocolate", 170), cup("Dark chocolate", 170)], "½ cup"],
	["Put the sugar (1 cup) in.", [sugar], "200 g"],
	["Put the powdered sugar (1 cup) in.", [sugar], "1 cup"],
	["Mix 2 cups all-purpose flour and 1 cup almond flour.", [flour, almond], "240 g, 96 g"],
	["Add 1 cup granulated sugar.", [sugar], "200 g"],
	["Add 1 cup granulated sugar.", [powdered], "1 cup"],
	["Put in the cooked cold rice (1 cup).", [cup("Rice", 185)], "1 cup"],
	["Stir in 1 tsp of the sugar.", [sugar], "1 tsp"],
	["Dust with 1 tbsp of the flour.", [flour], "1 tbsp"],
])("%s", (text, uses, said) => {
	const now = stepWords(text, uses, { lens: "metric", scale: 1 }).text
	expect(now.match(/[\d½]+ (?:g|ml|cups?|tsp|tbsp)\b/g)?.join(", ")).toBe(said)
})

test("spoons stay spoons, and a kilo reads in kilos", () => {
	expect(formatAmount(cup("butter", 43, 3, "tbsp"), { lens: "metric" })).toBe("3 tbsp")
	const el = { ...cup("Butter", 43, 3, "EL"), unitNormalized: "tbsp" }
	expect(formatAmount(el, { lens: "metric" })).toBe("3 EL")
	expect(formatAmount(cup("butter", 1135, 5), { lens: "metric" })).toBe("1.15 kg")
})

test("the units choice is there for a stick or a pack, and never hides the recipe's own", () => {
	const eggs = { unitKind: "count" }
	const grams = { unit: "g", unitKind: "mass", unitSystem: "metric" }
	const pack = { unit: "package", weight: { grams: 227, about: true } }
	const stick = { unit: "stick", weight: { grams: 113 } }
	const spoon = { unit: "tbsp", weight: { grams: 28 } }
	const oven = [{ text: "Bake at 180°C." }]
	expect(writtenIn([eggs, stick], oven)).toBe("us")
	expect(writtenIn([grams, stick])).toBe("original")
	expect(writtenIn([eggs, pack], oven)).toBe("original")
	expect(writtenIn([grams, pack])).toBe("original")
	expect(writtenIn([{ unit: "cup" }, pack, stick])).toBe("us")
	expect(writtenIn([eggs, spoon], oven)).toBe("metric")
	expect(writtenIn([grams, spoon])).toBe("metric")
})
