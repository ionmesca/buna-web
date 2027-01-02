import { describe, expect, test } from "vitest"
import { stepWords } from "./step-words"

const FLOUR = { value: 500, unit: "g", name: "bread flour" }
const STOCK = { value: 1, unit: "cup", name: "chicken stock" }
const words = (text: string, lens: "original" | "metric" | "us", scale = 1) =>
	stepWords(text, [FLOUR, STOCK, { value: 2, unit: "tbsp", name: "oil" }], { lens, scale })

describe("the words of a step", () => {
	test("as written, nothing changes", () => {
		const text = "Mix 500 g of flour with 1½ cups of water at 180°C."
		expect(words(text, "original")).toEqual({ text, kept: false })
	})

	test.each([
		["Tip in the 500 g flour.", "Tip in the 1 kg flour.", false],
		["Add 0.5 kg flour and 2 tablespoons oil.", "Add 1 kg flour and 4 tablespoons oil.", false],
		["Fry in 1 tbsp of the oil.", "Fry in 2 tbsp of the oil.", false],
		["Brush each one with 1 tbsp of the oil.", "Brush each one with 1 tbsp of the oil.", true],
		["Brush 200 ml moulds with oil.", "Brush 200 ml moulds with oil.", false],
		["Add 1,000 g flour.", "Add 2 kg flour.", false],
		["Tip in the flour (500 g).", "Tip in the flour (1 kg).", false],
		["Add 500 g flour and 1 cup water.", "Add 1 kg flour and 1 cup water.", true],
		["Drizzle each with 2 tbsp oil.", "Drizzle each with 2 tbsp oil.", true],
		["Bake 2 x 500 g flour loaves.", "Bake 2 x 500 g flour loaves.", true],
		["Add a 400 g (14 oz) tin.", "Add a 400 g (14 oz) tin.", false],
		["Mix 500 g flour and 3 eggs.", "Mix 1 kg flour and 3 eggs.", true],
		["Cook the stock from 1 cup to ½ cup.", "Cook the stock from 1 cup to ½ cup.", true],
		[
			"Fry for 5 more minutes at 200°C on both sides.",
			"Fry for 5 more minutes at 200°C on both sides.",
			false,
		],
		["Add a tablespoon of oil.", "Add a tablespoon of oil.", true],
		["Add 500 ml of water.", "Add 500 ml of water.", true],
		["Use a 400 g tin of tomatoes.", "Use a 400 g tin of tomatoes.", false],
		["Simmer for 20 minutes in a 2 litre pan.", "Simmer for 20 minutes in a 2 litre pan.", false],
		["Pour in the stock (1 cup / 240 ml).", "Pour in the stock (2 cups / 480 ml).", false],
		["Mix 500 g water and 500 g flour.", "Mix 500 g water and 1 kg flour.", true],
		["Pour 1 cup hot water onto the flour.", "Pour 1 cup hot water onto the flour.", true],
		["Add the flour and the sugar (500 g).", "Add the flour and the sugar (500 g).", true],
		["Ajoutez 1 500 g de flour.", "Ajoutez 1 500 g de flour.", true],
	])("twice the servings: %s", (text, now, kept) => {
		expect(words(text, "original", 2)).toEqual({ text: now, kept })
	})

	test.each([
		["Tip in the 500 g flour.", "Tip in the 1.1 lb flour."],
		["Add 200 to 250 ml of water.", "Add 6¾ to 8½ fl oz of water."],
		["Add 30 g (2 tbsp) butter.", "Add 30 g (2 tbsp) butter."],
		["Add 1 lb 4 oz flour.", "Add 1 lb 4 oz flour."],
		["Bake at 180°C for 20 minutes.", "Bake at 350°F for 20 minutes."],
	])("in US: %s", (text, now) => {
		expect(words(text, "us").text).toBe(now)
	})

	test("a cup turns into millilitres only when it is a liquid's", () => {
		expect(words("Add 1 cup stock.", "metric").text).toBe("Add 240 ml stock.")
		expect(words("Add 1 cup stock slowly.", "metric").text).toBe("Add 240 ml stock slowly.")
		expect(words("Add 1 cup stock powder.", "metric").text).toBe("Add 1 cup stock powder.")
		expect(words("Fold in 2 cups of grated cheese.", "metric").text).toBe(
			"Fold in 2 cups of grated cheese.",
		)
	})

	test("the numbers in an address are no amounts, and it still leads where it did", () => {
		const flour = { value: 200, unit: "g", name: "flour" }
		const text = "Add 200 g flour, as on https://example.com/200g-flour?id=1704067200."
		expect(stepWords(text, [flour], { lens: "original", scale: 2 })).toEqual({
			text: "Add 400 g flour, as on https://example.com/200g-flour?id=1704067200.",
			kept: false,
		})
	})

	test("an amount of something the import weighed is weighed too", () => {
		const flour = {
			value: 2,
			unit: "cups",
			name: "flour",
			amountCanonical: 250,
			unitCanonical: "g",
		}
		const read = (text: string) => stepWords(text, [flour], { lens: "metric", scale: 1 }).text
		expect(read("Add 1 cup flour.")).toBe("Add 125 g flour.")
		expect(read("Add 1 cup water and 1 cup flour.")).toBe("Add 1 cup water and 125 g flour.")
	})
})
