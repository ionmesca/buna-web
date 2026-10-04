// The review editor's draft and save payload (native ImportDraft.swift).
import { expect, test } from "vitest"
import {
	draftFromExtraction,
	draftProblem,
	type Extraction,
	editedData,
	keptLines,
	type ReviewEdit,
	reviewIssues,
} from "./review"
import type { DraftLine, ImportDraft } from "./types"

const extraction: Extraction = {
	title: " Lentil curry ",
	servings: 4,
	ingredients: ["200 g red lentils", "1 onion", ""],
	steps: [
		{
			text: "Rinse the lentils.",
			tip: "Until the water runs clear",
			ingredientUses: [{ ingredientIndex: 0, evidence: "lentils" }],
		},
		{ text: "Simmer 20 minutes.", timerMinutes: 20 },
		{ text: "" },
	],
	imageUrl: "https://example.com/curry.jpg",
	sourceUrl: "https://example.com/curry",
	sourceLabel: "Example Kitchen",
	components: [{ id: "c1", name: "dal", createdAtStepIndex: 1, ingredientUseIds: [] }],
	confidence: { fields: { servings: "low" }, ingredients: [1] },
	description: null,
}

/** The save payload review sends for a draft (what ReviewEditor's Save builds). */
function edit(draft: ImportDraft): ReviewEdit {
	const ingredients = keptLines(draft.ingredients)
	const steps = keptLines(draft.steps)
	return {
		title: draft.title,
		servings: draft.servings,
		ingredients: ingredients.map((line) => line.text),
		ingredientOrigins: ingredients.map((line) => line.from),
		steps: steps.map((line) => line.text),
		stepOrigins: steps.map((line) => line.from),
	}
}

test("a draft seeds the edited fields without blank rows, each line knowing its source", () => {
	expect(draftFromExtraction(extraction)).toEqual({
		title: "Lentil curry",
		servings: 4,
		ingredients: [
			{ text: "200 g red lentils", from: 0 },
			{ text: "1 onion", from: 1 },
		],
		steps: [
			{ text: "Rinse the lentils.", from: 0 },
			{ text: "Simmer 20 minutes.", from: 1 },
		],
	})
	expect(draftFromExtraction({ title: "x", servings: null }).servings).toBeNull()
})

test("saving needs a title, an ingredient and a step, as native and the backend", () => {
	const draft = draftFromExtraction(extraction)
	expect(draftProblem(draft)).toBeNull()
	expect(draftProblem({ ...draft, title: " " })).toBe("Give the recipe a title")
	expect(draftProblem({ ...draft, ingredients: [{ text: " ", from: null }] })).toBe(
		"Add at least one ingredient",
	)
	expect(draftProblem({ ...draft, steps: [{ text: "", from: null }] })).toBe(
		"Add at least one step",
	)
})

test("edited text replaces the extraction's while the photo, source, tips and timers ride along", () => {
	const draft = { ...draftFromExtraction(extraction), title: "Red lentil curry", servings: 2 }
	draft.steps = [{ text: "Rinse the lentils well.", from: 0 }, draft.steps[1] as DraftLine]
	const data = editedData(extraction, edit(draft))
	expect(data).toMatchObject({
		title: "Red lentil curry",
		servings: 2,
		ingredients: ["200 g red lentils", "1 onion"],
		imageUrl: "https://example.com/curry.jpg",
		sourceUrl: "https://example.com/curry",
		sourceLabel: "Example Kitchen",
		components: extraction.components,
	})
	expect(data.steps).toEqual([
		{
			text: "Rinse the lentils well.",
			tip: "Until the water runs clear",
			ingredientUses: [{ ingredientIndex: 0, evidence: "lentils" }],
		},
		{ text: "Simmer 20 minutes.", timerMinutes: 20 },
	])
	expect(data).not.toHaveProperty("confidence")
	expect(data).not.toHaveProperty("description")
})

test("adding or removing rows drops the index-addressed graph instead of misaligning it", () => {
	const draft = draftFromExtraction(extraction)
	draft.ingredients = [...draft.ingredients, { text: "1 tsp cumin", from: null }]
	const data = editedData(extraction, edit(draft))
	expect(data).not.toHaveProperty("components")
	expect(data.steps).toEqual([
		{ text: "Rinse the lentils.", tip: "Until the water runs clear" },
		{ text: "Simmer 20 minutes.", timerMinutes: 20 },
	])
})

test("a removed step takes its timer with it; the next step keeps its own", () => {
	const draft = draftFromExtraction(extraction)
	draft.steps = [draft.steps[1] as DraftLine, { text: "Serve.", from: null }]
	expect(editedData(extraction, edit(draft)).steps).toEqual([
		{ text: "Simmer 20 minutes.", timerMinutes: 20 },
		{ text: "Serve." },
	])
})

test("a caller that names no origins is matched by text, then by place", () => {
	const removed = editedData(extraction, {
		title: "Lentil curry",
		servings: 4,
		ingredients: ["200 g red lentils", "1 onion"],
		steps: ["Simmer 20 minutes."],
	})
	expect(removed.steps).toEqual([{ text: "Simmer 20 minutes.", timerMinutes: 20 }])
	expect(removed).not.toHaveProperty("components")
	const retyped = editedData(extraction, {
		title: "Lentil curry",
		servings: 4,
		ingredients: ["200 g red lentils", "1 onion"],
		steps: ["Rinse the lentils well.", "Simmer 20 minutes."],
	})
	expect(retyped.steps).toMatchObject([{ tip: "Until the water runs clear" }, { timerMinutes: 20 }])
	expect(retyped).toHaveProperty("components")
})

test("a source that gave no servings saves without inventing one", () => {
	const draft = draftFromExtraction({ ...extraction, servings: undefined })
	expect(editedData({ ...extraction, servings: undefined }, edit(draft))).not.toHaveProperty(
		"servings",
	)
})

test("review flags what the extraction doubted, once each", () => {
	expect(
		reviewIssues({
			extraction,
			gaps: [{ code: "missing_quantities" }, { code: "missing_quantities" }, { code: "unknown" }],
		}),
	).toEqual([
		{ code: "servings", message: "Check the servings" },
		{ code: "ingredients", message: "Check the highlighted ingredients against the source" },
		{ code: "missing_quantities", message: "Some ingredients have no amount" },
	])
	expect(reviewIssues({ readiness: "needs_review" })).toEqual([
		{ code: "needs_review", message: "Give it a quick read before you cook it" },
	])
	expect(reviewIssues({ readiness: "cook_ready" })).toEqual([])
})
