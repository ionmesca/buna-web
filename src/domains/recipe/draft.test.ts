// The editor's patch (native RecipeEditModelTests): nothing changed sends nothing, an untouched row
// goes back as stored, and an edit changes only what was touched.
import { expect, test } from "vitest"
import { type RecipeEditSource, recipeEditSchema } from "@/backend/schemas/recipe-edit"
import {
	draftFrom,
	draftProblem,
	isUnnamed,
	parseAmount,
	type RecipeDraft,
	recipePatch,
} from "./draft"

const stored = {
	_id: "recipes_1",
	title: "Tomato soup",
	ingredients: [
		{
			raw: "800 g tomatoes",
			name: "tomato",
			displayName: "Tomatoes",
			amount: 800,
			unit: "g",
			unitNormalized: "g",
			amountCanonical: 800,
			unitCanonical: "g",
			category: "produce",
			ingredientId: "ingredientTaxonomy_1",
			taxonomySuggestion: { id: "x" },
		},
		{ raw: "2 tbsp butter", name: "butter", amount: 2, unit: "tbsp", notes: "soft" },
		{ raw: "2-3 cloves garlic", name: "garlic", amount: 2, amountRange: { min: 2, max: 3 } },
	],
	steps: [
		{ text: "Roast the tomatoes.", timerMinutes: 25, ingredientIndices: [0] },
		{
			text: "Blend with the butter and garlic.",
			ingredientIndices: [1, 2],
			equipment: ["blender"],
		},
	],
	tips: ["Use ripe tomatoes."],
}

const source = recipeEditSchema.parse(stored) as RecipeEditSource
const edit = (change: (draft: RecipeDraft) => void) => {
	const draft = draftFrom(source)
	change(draft)
	return draft
}

test("the draft opens on what the Read page shows, and an untouched draft sends nothing", () => {
	const draft = draftFrom(source)
	expect(draft.ingredients.map((row) => [row.name, row.amount, row.note])).toEqual([
		["Tomatoes", "800 g", ""],
		["Butter", "2 tbsp", "soft"],
		["Garlic", "2–3", ""],
	])
	expect(draft.servings).toBe("")
	expect(recipePatch(source, draft)).toBeNull()
})

test("a title or servings edit sends only that field", () => {
	expect(
		recipePatch(
			source,
			edit((d) => {
				d.title = " Roast tomato soup "
			}),
		),
	).toEqual({
		id: "recipes_1",
		title: "Roast tomato soup",
	})
	expect(
		recipePatch(
			source,
			edit((d) => {
				d.servings = "4"
			}),
		),
	).toEqual({
		id: "recipes_1",
		servings: 4,
	})
})

test("an amount edit sends the typed measure, keeps the source line and the food, and leaves the steps alone", () => {
	const patch = recipePatch(
		source,
		edit((d) => {
			if (d.ingredients[0]) d.ingredients[0].amount = "1 kg"
		}),
	)
	expect(patch?.steps).toBeUndefined()
	expect(patch?.ingredients?.[0]).toEqual({
		raw: "800 g tomatoes",
		name: "tomato",
		amount: 1,
		unit: "kg",
		category: "produce",
		ingredientId: "ingredientTaxonomy_1",
	})
	// The untouched rows go back as stored (a stored key the update does not take is left behind).
	expect(patch?.ingredients?.slice(1)).toEqual([stored.ingredients[1], stored.ingredients[2]])
})

test("a renamed ingredient drops its taxonomy link and keeps its measure", () => {
	const patch = recipePatch(
		source,
		edit((d) => {
			if (d.ingredients[0]) d.ingredients[0].name = "Cherry tomatoes"
		}),
	)
	expect(patch?.ingredients?.[0]).toEqual({
		raw: "800 g tomatoes",
		name: "Cherry tomatoes",
		amount: 800,
		unit: "g",
		unitNormalized: "g",
		amountCanonical: 800,
		unitCanonical: "g",
	})
})

test("removing an ingredient repoints the steps' links and drops the ones to it", () => {
	const patch = recipePatch(
		source,
		edit((d) => void d.ingredients.splice(1, 1)),
	)
	expect(patch?.ingredients?.map((row) => row.name)).toEqual(["tomato", "garlic"])
	expect(patch?.steps).toEqual([
		{ text: "Roast the tomatoes.", timerMinutes: 25, ingredientIndices: [0] },
		{ text: "Blend with the butter and garlic.", ingredientIndices: [1], equipment: ["blender"] },
	])
})

test("a step edit swaps only the text; new rows and tips go out as typed, empty rows are dropped", () => {
	const patch = recipePatch(
		source,
		edit((d) => {
			if (d.steps[0]) d.steps[0].text = "Roast the tomatoes until they slump."
			d.steps.push({ key: "a", text: "Toast the bread." }, { key: "b", text: "  " })
			d.ingredients.push({ key: "c", name: "Bread", amount: "4 slices", note: "" })
			d.tips = [{ key: "d", text: "Serve hot." }]
		}),
	)
	expect(patch?.steps?.[0]).toEqual({
		text: "Roast the tomatoes until they slump.",
		timerMinutes: 25,
		ingredientIndices: [0],
	})
	expect(patch?.steps?.slice(2)).toEqual([{ text: "Toast the bread." }])
	expect(patch?.ingredients?.[3]).toEqual({
		raw: "4 slices Bread",
		name: "Bread",
		amount: 4,
		unit: "slices",
	})
	expect(patch?.tips).toEqual(["Serve hot."])
})

test("an ingredient without a name is an edit until it is named or emptied, never dropped", () => {
	const draft = edit((d) => {
		d.ingredients.push({ key: "a", name: "", amount: "200 g", note: "from the freezer" })
	})
	expect(recipePatch(source, draft)).not.toBeNull()
	expect(draft.ingredients.map(isUnnamed)).toEqual([false, false, false, true])
	// A stored one whose name is cleared keeps its place, and the steps their links to it.
	const cleared = edit((d) => {
		if (d.ingredients[1]) d.ingredients[1].name = " "
	})
	expect(cleared.ingredients.map(isUnnamed)).toEqual([false, true, false])
	expect(recipePatch(source, cleared)?.steps).toBeUndefined()
	const blank = edit((d) => {
		d.ingredients.push({ key: "b", name: "", amount: " ", note: "" })
	})
	expect(blank.ingredients.some(isUnnamed)).toBe(false)
	expect(recipePatch(source, blank)).toBeNull()
})

test("amounts read the way people type them", () => {
	expect(parseAmount("1½ cups")).toEqual({ amount: 1.5, unit: "cups" })
	expect(parseAmount("1 1/2 tsp")).toEqual({ amount: 1.5, unit: "tsp" })
	expect(parseAmount("200g")).toEqual({ amount: 200, unit: "g" })
	expect(parseAmount("0,5 l")).toEqual({ amount: 0.5, unit: "l" })
	expect(parseAmount("2–3 cloves")).toEqual({
		amount: 2,
		amountRange: { min: 2, max: 3 },
		unit: "cloves",
	})
	expect(parseAmount("3")).toEqual({ amount: 3 })
	expect(parseAmount("a pinch")).toEqual({ unit: "a pinch" })
	expect(parseAmount("  ")).toEqual({})
})

test("a draft without a title, or with servings that are not a count, cannot be saved", () => {
	expect(
		draftProblem(
			edit((d) => {
				d.title = "  "
			}),
		),
	).toBe("Give the recipe a title")
	expect(
		draftProblem(
			edit((d) => {
				d.servings = "2.5"
			}),
		),
	).toMatch(/whole number/)
	expect(
		draftProblem(
			edit((d) => {
				d.servings = ""
			}),
		),
	).toBeUndefined()
})
