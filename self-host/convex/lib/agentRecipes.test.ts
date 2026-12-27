// A recipe an agent reads and sends back whole is the recipe that was there: every line and step of
// Buna's own catalog.
import { expect, it } from "vitest"
import type { FakeDoc } from "../../../src/backend/fake/db"
import catalog from "../../catalog/recipes.json"
import { keptAsStored, wholeRecipe } from "./agentRecipes"
import { ingredientRow } from "./ingredientLine"
import { editedFields, type RecipeInput, recipeRow } from "./recipeInput"

/** As a Buna stores them. */
const recipes = (catalog as unknown as RecipeInput[]).map(
	(recipe) => JSON.parse(JSON.stringify(recipeRow(recipe))) as FakeDoc,
)

/** As it travels: JSON, with the parts in an order of the agent's own. */
function sentBack(recipe: FakeDoc) {
	const { ingredients, steps } = JSON.parse(JSON.stringify(wholeRecipe(recipe))) as RecipeInput
	const turned = ingredients.map((line) =>
		typeof line === "string" ? line : Object.fromEntries(Object.entries(line).reverse()),
	)
	return { ingredients: turned, steps } as Pick<RecipeInput, "ingredients" | "steps">
}

it("keeps every line and step of the catalog when they come back as they were read", () => {
	expect(recipes.length).toBeGreaterThan(200)
	for (const recipe of recipes) {
		const edits = sentBack(recipe)
		const { ingredients, steps } = keptAsStored(recipe, edits, editedFields(recipe, edits))
		expect({ ingredients, steps }).toEqual({ ingredients: recipe.ingredients, steps: recipe.steps })
	}
})

it("says all a line holds, so a line sent back with a change keeps the rest", () => {
	let checked = 0
	for (const recipe of recipes)
		for (const [at, line] of wholeRecipe(recipe).ingredients.entries()) {
			const stored = (recipe.ingredients as Array<{ notes?: string; amount?: number }>)[at]
			const read = ingredientRow(line)
			expect([read.amount, read.notes?.trim()]).toEqual([stored?.amount, stored?.notes?.trim()])
			checked++
		}
	expect(checked).toBeGreaterThan(3000)
})

it("reads a line as the app's editor left it, not as it was first written", () => {
	const read = (item: object) =>
		wholeRecipe({ _id: "recipes_1", _creationTime: 0, ingredients: [item] } as FakeDoc)
			.ingredients[0]
	const raw = "250 g red lentils, rinsed"
	const renamed = { raw, name: "Green lentils", amount: 250, unit: "g", notes: "rinsed" }
	expect(ingredientRow(read(renamed))).toMatchObject({ displayName: "Green lentils", amount: 250 })
	expect(read({ raw, name: "Red lentils", notes: "rinsed" })).toBe("Red lentils, rinsed")
	expect(read({ raw, name: "Red lentils", amount: 2, unit: "tins" })).toBe("2 tins Red lentils")
})
