// How a written ingredient line is read: the amount people scale and shop by, and the aisle.
import { expect, it } from "vitest"
import catalog from "../../catalog/recipes.json"
import { aisleFor } from "./aisle"
import { type IngredientInput, ingredientRow } from "./ingredientLine"

it.each([
	["250 g red lentils, rinsed", 250, "g", "Red lentils", "rinsed"],
	["500g minced beef", 500, "g", "Minced beef", undefined],
	["½ tsp salt", 0.5, "tsp", "Salt", undefined],
	["1½ tbsp harissa paste", 1.5, "tbsp", "Harissa paste", undefined],
	["1 1/2 cups plain flour", 1.5, "cup", "Plain flour", undefined],
	["1/2 avocado", 0.5, undefined, "Avocado", undefined],
	["1,5 kg potatoes", 1.5, "kg", "Potatoes", undefined],
	["2 cloves of garlic, crushed", 2, "cloves", "Garlic", "crushed"],
	["2 teaspoons ground cumin", 2, "tsp", "Ground cumin", undefined],
	["A pinch of salt", 1, "pinch", "Salt", undefined],
	["2 x 400 g tins chickpeas, drained", 2, "tins", "Chickpeas", "400 g each, drained"],
	["1 can (400 g) tomatoes", 1, "can", "Tomatoes", "400 g"],
	["6 x 100 g cod fillets", 600, "g", "Cod fillets", undefined],
	[
		"1 onion (small, or half a big one), diced",
		1,
		undefined,
		"Onion (small, or half a big one)",
		"diced",
	],
	["1,000 g flour", 1000, "g", "Flour", undefined],
	["1⁄2 cup milk", 0.5, "cup", "Milk", undefined],
	["400g/14oz tin tomatoes", 1, "tin", "Tomatoes", "400 g"],
	["2 (400g) tins chickpeas", 2, "tins", "Chickpeas", "400g"],
	["1 heaped tbsp sugar", 1, "tbsp", "Sugar", undefined],
	["2 large cloves garlic", 2, "cloves", "Garlic", undefined],
	["2 cm piece of ginger", 2, "cm", "Ginger", undefined],
	["4 fl oz cream", 4, "fl oz", "Cream", undefined],
	["2 lemons", 2, undefined, "Lemons", undefined],
	["1 l water", 1, "l", "Water", undefined],
	["Salt and pepper", undefined, undefined, "Salt and pepper", undefined],
])("reads %s", (line, amount, unit, displayName, notes) => {
	const row = ingredientRow(line)
	expect({ ...row }).toMatchObject({ raw: line, displayName })
	expect([row.amount, row.unit, row.notes]).toEqual([amount, unit, notes])
})

it.each([
	"1 cup plus 2 tbsp flour",
	"1 lb 2 oz potatoes",
	"1/2-inch piece ginger",
	"70% dark chocolate",
])("leaves %s as written rather than read half of it", (line) => {
	expect(ingredientRow(line)).toMatchObject({ displayName: line, amount: undefined })
})

it("keeps both ends of a range", () => {
	expect(ingredientRow("3–4 garlic cloves")).toMatchObject({
		amount: 3,
		amountRange: { min: 3, max: 4 },
		name: "garlic cloves",
	})
	expect(ingredientRow("2 to 3 tbsp oil")).toMatchObject({ amount: 2, unit: "tbsp", name: "oil" })
})

it("marks an estimated amount and keeps the line without the mark", () => {
	expect(ingredientRow("~1 1/2 tsp salt")).toMatchObject({
		amount: 1.5,
		amountEstimated: true,
		raw: "1 1/2 tsp salt",
	})
})

it("takes what an agent says outright over what the line reads as", () => {
	expect(
		ingredientRow({ line: "Juice of 1/2 lemon", name: "lemon juice", amount: 1.5, unit: "tbsp" }),
	).toMatchObject({ raw: "Juice of 1/2 lemon", name: "lemon juice", amount: 1.5, unit: "tbsp" })
	expect(ingredientRow({ line: "flour", amount: 200, unit: "Grams" })).toMatchObject({
		unit: "g",
		unitKind: "mass",
	})
})

it.each([
	["Tomato paste", "pantry"],
	["Cherry tomatoes", "produce"],
	["Coconut milk", "pantry"],
	["Whole milk", "dairy"],
	["Peanut butter", "pantry"],
	["Lean ground beef", "meat"],
	["Ground cumin", "pantry"],
	["Chicken stock", "pantry"],
	["Garlic cloves", "produce"],
	["Flour tortilla", "bakery"],
	["Frozen peas", "frozen"],
	["Something else", undefined],
])("%s is in %s", (name, aisle) => {
	expect(aisleFor(name)).toBe(aisle)
})

it("knows the aisle of nearly everything in Buna's catalog", () => {
	const rows = (catalog as Array<{ ingredients: IngredientInput[] }>).flatMap((recipe) =>
		recipe.ingredients.map(ingredientRow),
	)
	const unknown = rows.filter((row) => !row.category && !/water|liquid/.test(row.name))
	expect(unknown.length / rows.length).toBeLessThan(0.02)
})
