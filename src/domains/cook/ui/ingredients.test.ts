// Cook's step chips follow native preparationChips: a fresh preparation graph gives each step its
// own amounts (sugar split 50 g and 150 g across two steps, not 200 g twice), then the components
// it touches and the implicit supplies as text; a stale or invalid graph falls back to the step's
// linked ingredients with their whole amounts.

import { describe, expect, test } from "vitest"
import { cookRecipeSchema } from "@/backend/schemas/cook"
import { aisleIcon } from "@/design-system/art/aisles"
import {
	alsoText,
	foodUses,
	inParts,
	linkedIndices,
	servingsLine,
	stepChips,
	stepsRead,
} from "./ingredients"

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
	chips.map((c) =>
		[c.amount ?? "", c.name, c.ingredient ? aisleIcon(c.ingredient.category) : "text"].join(" | "),
	)

describe("with a fresh preparation graph", () => {
	test("each step shows its own share of an ingredient, and egg parts by name", () => {
		const r = recipe(fresh)
		expect(faces(stepChips(r, 0, "original", 1))).toEqual([
			"50 g | Sugar | packaged",
			"4 | egg yolks | dairy",
		])
		expect(faces(stepChips(r, 1, "original", 1))).toEqual([
			"150 g | Sugar | packaged",
			"1 | egg white | dairy",
			" | Batter | text",
		])
	})

	test("amounts scale; a unit that repeats the name is the name; seasoning reads to taste", () => {
		const r = recipe(fresh)
		expect(faces(stepChips(r, 2, "original", 1))).toEqual([
			"1 | Garlic cloves | bag",
			"1 | egg | dairy",
			" | Salt, to taste | bag",
			" | Cooking water | text",
		])
		expect(stepChips(r, 0, "original", 2)[0]?.amount).toBe("100 g")
		expect(faces(stepChips(r, 2, "original", 2)).slice(0, 2)).toEqual([
			"2 | Garlic cloves | bag",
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
			"200 g | Sugar | packaged",
			"4 | Eggs | dairy",
		])
		expect(stepChips(r, 0, "original", 1).map((c) => c.inAll)).toEqual([true, true])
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
		"500 ml | Vegetable broth | bag",
		"about 1 tsp | Ground cumin | bag",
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
		expect(stepChips(r, 0, "original", 2).map((c) => c.amount)).toEqual([
			"about 12 tbsp",
			"2 loaves",
		])
	})

	test("the servings line names the lens, and drops servings a recipe does not state", () => {
		expect(servingsLine(4, "metric")).toBe("For 4 · In metric")
		expect(servingsLine(4, "original")).toBe("For 4")
		expect(servingsLine(undefined, "us")).toBe("In US units")
	})
})

test("a step's words follow the servings and the units, and it says when a number did not", () => {
	const dough = cookRecipeSchema.parse({
		_id: "r2",
		title: "Dough",
		servings: 2,
		ingredients: [{ name: "Flour", amount: 300, unit: "g" }],
		steps: [
			{ text: "Mix the 300 g flour with 190 ml of water.", ingredientIndices: [0] },
			{ text: "Bake at 200°C.", tip: "Up to 220°C in a small oven." },
		],
	})
	expect(stepsRead(dough, "original", 1)).toMatchObject(dough.steps)
	expect(stepsRead(dough, "original", 2)[0]).toMatchObject({
		text: "Mix the 600 g flour with 190 ml of water.",
		stillFor: 2,
	})
	expect(stepsRead(dough, "us", 2)[1]).toMatchObject({
		text: "Bake at 400°F.",
		tip: "Up to 425°F in a small oven.",
	})
})

describe("a recipe in parts, measured in sticks and cups", () => {
	const cake = cookRecipeSchema.parse({
		_id: "r9",
		title: "Cheesecake",
		ingredients: [
			{ name: "Butter", amount: 1, unit: "stick", section: "Crust", weight: { grams: 113 } },
			{ name: "Sugar", amount: 2, unit: "tbsp", section: "Crust" },
			{ name: "Sugar", amount: 1, unit: "cup", section: "Filling", weight: { grams: 200 } },
			{ name: "Crackers", amount: 1, unit: "sleeve", weight: "heavy" },
		],
		steps: [
			{ text: "Brown the butter.", ingredientIndices: [0] },
			{ text: "Rub ½ cup of the sugar with the zest.", ingredientIndices: [2] },
		],
	})

	test("says the grams, in the chip and in the step's words", () => {
		expect(stepChips(cake, 0, "metric", 1)[0]?.amount).toBe("113 g")
		expect(stepChips(cake, 0, "original", 1)[0]?.amount).toBe("1 stick")
		expect(stepsRead(cake, "metric", 1)[1]?.text).toBe("Rub 100 g of the sugar with the zest.")
	})

	test("a spoon stays a spoon in any language", () => {
		const butter = {
			raw: "3 EL Butter",
			name: "Butter",
			amount: 3,
			unit: "EL",
			unitNormalized: "tbsp",
		}
		const r = cookRecipeSchema.parse({
			_id: "r10",
			title: "Kuchen",
			ingredients: [{ ...butter, weight: { grams: 43 } }],
			steps: [{ text: "Melt.", ingredientIndices: [0] }],
		})
		expect(stepChips(r, 0, "metric", 1)[0]?.amount).toBe("3 EL")
	})

	test("fluid ounces convert as the backend spells them", () => {
		const milk = { name: "Milk", amount: 8, unit: "fl oz", unitNormalized: "fl_oz" }
		const r = cookRecipeSchema.parse({
			_id: "r11",
			title: "Custard",
			ingredients: [milk],
			steps: [{ text: "Warm.", ingredientIndices: [0] }],
		})
		expect(stepChips(r, 0, "metric", 1)[0]?.amount).toBe("235 ml")
	})

	test("a step's own share of a cup weighs its share of the grams", () => {
		const shared = {
			...cake,
			preparation: {
				ingredientUses: [{ id: "a", ingredientIndex: 2, stepIndex: 1, amount: 0.5, unit: "cup" }],
				components: [],
				componentUses: [],
				implicitUses: [],
			},
		}
		expect(stepChips(shared, 1, "metric", 1)[0]?.amount).toBe("100 g")
		expect(stepChips(shared, 1, "us", 1)[0]?.amount).toBe("½ cup")
	})

	test("lists each part with its own lines; one without a part comes first", () => {
		expect(
			inParts(cake.ingredients).map(({ title, indices }) => [title, indices.map(({ i }) => i)]),
		).toEqual([
			[undefined, [3]],
			["Crust", [0, 1]],
			["Filling", [2]],
		])
	})

	test("has the recipe's other measure beside it, never the same one twice", () => {
		expect(stepChips(cake, 0, "metric", 1)[0]?.also).toBe("1 stick")
		expect(stepChips(cake, 0, "original", 2)[0]?.also).toBe("225 g")
		expect(alsoText({ name: "Sugar", amount: 200, unit: "g" }, "metric", 1)).toBeUndefined()
		expect(alsoText({ name: "Eggs", amount: 4 }, "original", 1)).toBeUndefined()
	})

	test("says where else the same food goes: another part's line, or the steps that share one", () => {
		expect(foodUses(cake, { index: 2, step: 1 }, "original", 1)).toEqual([
			{ where: "Crust", amount: "2 tbsp", here: false },
			{ where: "Filling", amount: "1 cup", here: true },
		])
		expect(foodUses(cake, { index: 0, step: 0 }, "original", 1)).toEqual([])
		const split = recipe(fresh)
		expect(foodUses(split, { index: 0, step: 1 }, "original", 1)).toEqual([
			{ where: "Step 1", amount: "50 g", here: false },
			{ where: "Step 2", amount: "150 g", here: true },
		])
		// Steps that only link one line don't say how they share it.
		expect(foodUses(recipe(), { index: 0, step: 0 }, "original", 1)).toEqual([
			{ where: "Step 1", amount: undefined, here: true },
			{ where: "Step 2", amount: undefined, here: false },
		])
	})

	test("a food used twice in one step keeps both uses, and a line without a part says its step", () => {
		const eggs = recipe(fresh)
		const twice = {
			...eggs,
			preparation: eggs.preparation && {
				...eggs.preparation,
				ingredientUses: [
					{ id: "y", ingredientIndex: 1, stepIndex: 0, amount: 4, form: "yolks" },
					{ id: "w", ingredientIndex: 1, stepIndex: 0, amount: 2, form: "whites" },
				],
			},
		}
		const uses = foodUses(twice, { index: 1, step: 0, use: "use-w" }, "original", 1)
		expect(uses.map(({ where, amount, here }) => [where, amount, here])).toEqual([
			["Step 1, egg yolks", "4", false],
			["Step 1, egg whites", "2", true],
		])
		const sugared = {
			...cake,
			ingredients: [
				...cake.ingredients,
				{ name: "Sugar", amount: 50, unit: "g" },
				{ name: "Sugar", amount: 5, unit: "g" }, // no step takes it, so there is nowhere to name
			],
			steps: [...cake.steps, { text: "Dust.", timers: [], ingredientIndices: [4] }],
		}
		expect(foodUses(sugared, { index: 4, step: 2 }, "original", 1)).toEqual([
			{ where: "Crust", amount: "2 tbsp", here: false },
			{ where: "Filling", amount: "1 cup", here: false },
			{ where: "Step 3", amount: "50 g", here: true },
		])
	})

	test("an estimate is one in both measures", () => {
		const butter = { ...cake.ingredients[0], amountEstimated: true }
		expect(alsoText(butter, "metric", 1)).toBe("about 1 stick")
	})
})

test("a step names a tool where it comes up first, in the units on show", () => {
	const cake = cookRecipeSchema.parse({
		_id: "r10",
		steps: [{ text: "Line it." }, { text: "Blend." }, { text: "Pour it in." }],
		kitchenTools: [
			{
				key: "springform-tin",
				name: "Springform tin",
				size: { value: [9], unit: "inch" },
				needed: true,
				steps: [0, 2],
			},
			{ key: "food-processor", name: "Food processor", needed: true, steps: [1] },
			{ key: "frying-pan", name: "Frying pan", needed: false, steps: [2] },
		],
	})
	expect(stepsRead(cake, "metric", 1).map(({ tools }) => tools)).toEqual([
		[{ key: "springform-tin", name: "Springform tin", size: "23\u00a0cm" }],
		[{ key: "food-processor", name: "Food processor" }],
		[],
	])
})
