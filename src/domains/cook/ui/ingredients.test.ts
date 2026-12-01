// Cook's step chips follow native preparationChips: a fresh preparation graph gives each step its
// own amounts (sugar split 50 g and 150 g across two steps, not 200 g twice), then the components
// it touches and the implicit supplies as text; a stale or invalid graph falls back to the step's
// linked ingredients with their whole amounts.
import { describe, expect, test } from "vitest"
import { cookRecipeSchema } from "@/backend/schemas/cook"
import { categoryIcon, linkedIndices, servingsLine, stepChips } from "./ingredients"

const fresh = { available: true, valid: true, stale: false }

const recipe = (preparationStatus?: Record<string, boolean>) =>
	cookRecipeSchema.parse({
		_id: "r1",
		title: "Sponge",
		ingredients: [
			{ name: "Sugar", amount: 200, unit: "g", category: "pantry" },
			{ name: "Eggs", amount: 4, category: "Dairy" },
			{ name: "Garlic cloves", amount: 2, unit: "clove" },
			{ name: "Salt" },
		],
		steps: [
			{ text: "Beat the sugar with the yolks.", ingredientIndices: [0, 1, 7] },
			{ text: "Whisk the whites with the rest of the sugar.", ingredientIndices: [0, 1] },
			{ text: "Season." },
		],
		preparation: {
			ingredientUses: [
				{ id: "a", ingredientIndex: 0, stepIndex: 0, amount: 50, unit: "g" },
				{ id: "b", ingredientIndex: 1, stepIndex: 0, amount: 4, form: "yolks" },
				{ id: "c", ingredientIndex: 0, stepIndex: 1, amount: 150, unit: "g" },
				{ id: "d", ingredientIndex: 1, stepIndex: 1, amount: 1, form: "whites" },
				{ id: "e", ingredientIndex: 2, stepIndex: 2, amount: 1, unit: "clove" },
				{ id: "h", ingredientIndex: 1, stepIndex: 2, amount: 1, unit: "egg" },
				{ id: "f", ingredientIndex: 3, stepIndex: 2, role: "season" },
				{ id: "g", ingredientIndex: 9, stepIndex: 2, amount: 1 },
				{ broken: true },
			],
			components: [{ id: "batter", name: "Batter" }],
			componentUses: [{ componentId: "batter", stepIndex: 1 }],
			implicitUses: [{ id: "w", name: "Cooking water", stepIndex: 2, amount: 2, unit: "l" }],
		},
		preparationStatus,
	})

const faces = (chips: ReturnType<typeof stepChips>) =>
	chips.map((c) => [c.amount ?? "", c.name, c.icon ?? "text"].join(" | "))

describe("with a fresh preparation graph", () => {
	test("each step shows its own share of an ingredient, and egg parts by name", () => {
		const r = recipe(fresh)
		expect(faces(stepChips(r, 0, "original", 1))).toEqual([
			"50 g | Sugar | pantry",
			"4 | egg yolks | dairy",
		])
		expect(faces(stepChips(r, 1, "original", 1))).toEqual([
			"150 g | Sugar | pantry",
			"1 | egg white | dairy",
			" | Batter | text",
		])
	})

	test("amounts scale; a unit that repeats the name is the name; seasoning reads to taste", () => {
		const r = recipe(fresh)
		expect(faces(stepChips(r, 2, "original", 1))).toEqual([
			"1 | Garlic cloves | packaged",
			"1 | egg | dairy",
			" | Salt, to taste | packaged",
			" | Cooking water | text",
		])
		expect(stepChips(r, 0, "original", 2)[0]?.amount).toBe("100 g")
		expect(faces(stepChips(r, 2, "original", 2)).slice(0, 2)).toEqual([
			"2 | Garlic cloves | packaged",
			"2 | Eggs | dairy",
		])
	})

	test("the rail lifts the ingredients the step uses", () => {
		expect([...linkedIndices(recipe(fresh), 1)]).toEqual([0, 1])
	})
})

describe("without a fresh graph", () => {
	test.each([
		["no status", undefined],
		["stale", { ...fresh, stale: true }],
		["invalid", { ...fresh, valid: false }],
	])("%s: the step's linked ingredients, whole, and no implicit supplies", (_, status) => {
		const r = recipe(status)
		// Both steps link the sugar and the eggs, so neither step claims the whole amount.
		expect(faces(stepChips(r, 0, "original", 1))).toEqual([
			"200 g in all | Sugar | pantry",
			"4 in all | Eggs | dairy",
		])
		expect(stepChips(r, 2, "original", 1)).toEqual([])
		expect([...linkedIndices(r, 0)]).toEqual([0, 1, 7])
	})
})

test("a line only one step links keeps its plain amount", () => {
	const r = cookRecipeSchema.parse({
		_id: "soup",
		ingredients: [
			{ name: "Vegetable broth", amount: 500, unit: "ml" },
			{ name: "Ground cumin", amount: 1, unit: "tsp", amountEstimated: true },
		],
		steps: [
			{ text: "Add the spices with a splash of broth.", ingredientIndices: [0, 1] },
			{ text: "Pour in the stock.", ingredientIndices: [0] },
		],
	})
	expect(faces(stepChips(r, 0, "original", 1))).toEqual([
		"500 ml in all | Vegetable broth | packaged",
		"about 1 tsp | Ground cumin | packaged",
	])
})

describe("labels", () => {
	test("a slug-only ingredient reads as words; a display name wins", () => {
		const r = cookRecipeSchema.parse({
			_id: "r",
			ingredients: [{ name: "olive-oil" }, { name: "x", displayName: "Extra virgin olive oil" }],
			steps: [{ text: "Warm.", ingredientIndices: [0, 1] }],
		})
		expect(stepChips(r, 0, "original", 1).map((c) => c.name)).toEqual([
			"Olive oil",
			"Extra virgin olive oil",
		])
	})

	test("a whole amount whose unit only repeats the name drops the unit", () => {
		const r = cookRecipeSchema.parse({
			_id: "r",
			ingredients: [{ name: "eggs", amount: 2, unit: "eggs" }],
			steps: [{ text: "Crack.", ingredientIndices: [0] }],
		})
		expect(stepChips(r, 0, "original", 1)[0]).toMatchObject({ name: "Eggs", amount: "2" })
	})

	test("an amount Buna estimated for an import says about, and scales like any other", () => {
		const r = cookRecipeSchema.parse({
			_id: "r",
			ingredients: [
				{ name: "butter", amount: 6, unit: "tbsp", amountEstimated: true },
				{ name: "bread", amount: 1, unit: "loaf" },
			],
			steps: [{ text: "Butter the bread.", ingredientIndices: [0, 1] }],
		})
		expect(stepChips(r, 0, "original", 2).map((c) => c.amount)).toEqual(["about 12 tbsp", "2 loaf"])
	})

	test("the aisle picks the glyph, case-blind, with a packet for anything else", () => {
		expect(categoryIcon("Produce")).toBe("produce")
		expect(categoryIcon(undefined)).toBe("packaged")
	})

	test("the servings line names the lens, and drops servings a recipe does not state", () => {
		expect(servingsLine(4, "metric")).toBe("Serves 4 · In metric")
		expect(servingsLine(undefined, "original")).toBe("As written")
	})
})
