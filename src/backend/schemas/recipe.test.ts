import { expect, test } from "vitest"
import { recipeSchema } from "./recipe"
import { cookLogsSchema, pantryEntriesSchema } from "./recipe-household"

test("a recipe row reads tolerantly: odd fields read as absent, indexes stay put", () => {
	const recipe = recipeSchema.parse({
		_id: "recipes_1",
		title: "  ",
		servings: "four",
		times: { total: 35.6 },
		description: "Soft and warm.",
		allergens: { contains: ["Milk"], mayContain: [] },
		ingredients: [
			{ name: "olive-oil", amount: 2, unit: "tbsp", section: "Dressing" },
			42,
			{ displayName: "Fresh basil", name: "basil", amount: "a lot" },
		],
		steps: [{ text: "Stir.", ingredientIndices: [0, "2", 2.5, -1, 2] }],
		tips: ["Keep it warm.", 3, ""],
		feedbackSummary: { upCount: 2 },
	})
	expect(recipe).toMatchObject({
		id: "recipes_1",
		title: "Recipe",
		servings: 1,
		hasSourceServings: false,
		times: { total: 35 },
		description: "Soft and warm.",
		allergens: { contains: ["Milk"], mayContain: [] },
		tips: ["Keep it warm."],
		feedback: { up: 2, down: 0 },
		timesMade: 0,
	})
	expect(recipe?.ingredients.map((i) => [i.index, i.label, i.amount])).toEqual([
		[0, "Olive oil", 2],
		[1, "Ingredient", undefined],
		[2, "Fresh basil", undefined],
	])
	expect(recipe?.steps[0]?.ingredientIndices).toEqual([0, 2])
	expect(recipe?.ingredients[0]?.section).toBe("Dressing")
	expect(recipeSchema.parse(null)).toBeNull()
})

test("an allergen list that can't be read is no list, never an empty one", () => {
	const allergens = (value: unknown) =>
		recipeSchema.parse({ _id: "r", title: "Dal", allergens: value })?.allergens
	expect(allergens(undefined)).toBeUndefined()
	expect(allergens({ contains: ["Milk", 3], mayContain: [] })).toBeUndefined()
	expect(allergens({ mayContain: ["Milk"] })).toBeUndefined()
	expect(allergens({ contains: ["Milk"], mayContain: null })).toMatchObject({ contains: ["Milk"] })
	expect(allergens({ contains: [], mayContain: [] })).toEqual({ contains: [], mayContain: [] })
})

test("timers need trusted cook details or a step that states the time; an old one is named from its step", () => {
	const step = {
		text: "Add the mince and brown it, stirring.",
		timerMinutes: 8,
		timers: [{ id: "t", label: "Brown", durationMinutes: 0 }],
	}
	const trusted = recipeSchema.parse({ _id: "r", steps: [step] })
	expect(trusted?.steps[0]?.timers).toEqual([
		{ id: "step-0-legacy", label: "Add the mince", minutes: 8 },
	])
	const review = recipeSchema.parse({ _id: "r", importReadiness: "needs_review", steps: [step] })
	expect(review?.steps[0]?.timers).toEqual([])
	expect(review?.importReadiness).toBe("needs_review")

	const stated = {
		text: "Simmer for 20 to 25 minutes.",
		timers: [{ id: "s", label: "Simmer the sauce", durationMinutes: 25, durationMinutesMin: 20 }],
	}
	const simmer = recipeSchema.parse({ _id: "r", importReadiness: "extracted", steps: [stated] })
	expect(simmer?.steps[0]?.timers).toEqual([
		{ id: "s", label: "Simmer the sauce", minutes: 25, fromMinutes: 20 },
	])
})

test("nutrition, source and archive read as the page shows them", () => {
	const recipe = recipeSchema.parse({
		_id: "r",
		nutritionSummary: {
			perServing: { calories: 380.7, fatG: 0 },
			confidence: "weird",
			source: "imported",
		},
		source: { url: "https://example.com/a" },
		sourceMeta: { platform: "youtube", embedUrl: "https://example.com/embed" },
		deletedAt: 5,
	})
	expect(recipe?.nutrition).toMatchObject({
		calories: 380,
		fatG: 0,
		confidence: "none",
		source: "imported",
	})
	expect(recipe?.source).toEqual({
		url: "https://example.com/a",
		label: undefined,
		platform: "youtube",
		authorHandle: undefined,
		embedUrl: "https://example.com/embed",
	})
	expect(recipe?.archivedAt).toBe(5)
})

test("cook logs keep readable rows and find a Library cook's feeling in its metadata", () => {
	expect(
		cookLogsSchema.parse({
			events: [
				{ _id: "a", eventType: "feedback", sentiment: "up", note: " Lovely " },
				{ _id: "b", eventType: "manual", metadata: { sentiment: "down" } },
				{ _id: "c", eventType: "manual", metadata: "odd" },
				{ eventType: "manual" },
			],
		}),
	).toEqual([
		{ id: "a", eventType: "feedback", occurredAt: undefined, sentiment: "up", note: "Lovely" },
		{ id: "b", eventType: "manual", occurredAt: undefined, sentiment: "down", note: undefined },
		{ id: "c", eventType: "manual", occurredAt: undefined, sentiment: "none", note: undefined },
	])
	expect(cookLogsSchema.parse(null)).toEqual([])
})

test("pantry rows read by their warmest name", () => {
	expect(
		pantryEntriesSchema.parse({
			items: [
				{ name: "olive-oil", displayName: "Olive oil", ingredientId: "t1" },
				{ name: "salt", ingredientVisual: { displayName: "Sea salt" } },
				{ notAName: true },
			],
		}),
	).toEqual([
		{ name: "Olive oil", ingredientId: "t1" },
		{ name: "Sea salt", ingredientId: undefined },
	])
})

test("an import's notice shows while open, and not once closed or of an unknown kind", () => {
	const open = recipeSchema.parse({ _id: "r", importNotice: { kind: "amounts_estimated" } })
	expect(open?.importNotice).toBe("amounts_estimated")
	const closed = recipeSchema.parse({
		_id: "r",
		importNotice: { kind: "steps_written", dismissedAt: 5 },
	})
	expect(closed?.importNotice).toBeUndefined()
	const both = recipeSchema.parse({ _id: "r", importNotice: { kind: "steps_and_amounts_written" } })
	expect(both?.importNotice).toBe("steps_and_amounts_written")
	const unknown = recipeSchema.parse({ _id: "r", importNotice: { kind: "wrote_a_poem" } })
	expect(unknown?.importNotice).toBeUndefined()
	expect(unknown?.title).toBe("Recipe")
})

test("an amount Buna estimated keeps its mark, and an odd mark is dropped, not the row", () => {
	const recipe = recipeSchema.parse({
		_id: "r",
		ingredients: [
			{ raw: "6 tbsp butter", name: "butter", amount: 6, unit: "tbsp", amountEstimated: true },
			{ raw: "1 loaf bread", name: "bread", amount: 1, amountEstimated: "yes" },
		],
	})
	expect(recipe?.ingredients.map((i) => [i.label, i.amountEstimated])).toEqual([
		["Butter", true],
		["Bread", undefined],
	])
})

test("a recipe shows its screen-sized photo copy only while it was made from the current photo", () => {
	const photo = "https://files.example/photo.jpg"
	const copy = "https://files.example/screen.webp"
	const read = (fields: Record<string, string>) =>
		recipeSchema.parse({ _id: "recipes_1", title: "Dal", ...fields })?.imageUrl
	expect(read({ imageUrl: photo, displayUrl: copy, displaySourceUrl: photo })).toBe(copy)
	expect(
		read({ imageUrl: photo, displayUrl: copy, displaySourceUrl: "https://files.example/old.jpg" }),
	).toBe(photo)
	expect(read({ imageUrl: photo })).toBe(photo)
	expect(read({ displayUrl: copy, displaySourceUrl: copy })).toBeUndefined()
})

test("a recipe without a photo shows the picture drawn from its ingredients", () => {
	const drawn = "https://files.example/drawn.webp"
	const read = (fields: Record<string, string>) =>
		recipeSchema.parse({ _id: "r1", title: "Dal", ...fields })
	expect(read({ displayUrl: drawn })).toMatchObject({ imageUrl: drawn, drawn: true })
	expect(read({ imageUrl: "https://files.example/photo.jpg" })).toMatchObject({ drawn: false })
	expect(read({})).toMatchObject({ imageUrl: undefined, drawn: false })
})

test("the tools a recipe names: an odd one is left out, and none is no tools", () => {
	const tin = { key: "cake-tin", name: "Cake tin", needed: true, steps: [0] }
	const tools = (kitchenTools: unknown) => recipeSchema.parse({ _id: "r", kitchenTools })?.tools
	expect(
		tools([
			{ ...tin, size: { value: [8], unit: "inch" }, count: 3 },
			{ ...tin, size: { value: "big" } },
			{ ...tin, key: "../secret" },
			"pan",
		]),
	).toEqual([{ ...tin, size: { value: [8], unit: "inch" }, count: 3 }, tin])
	expect(tools(undefined)).toEqual([])
})
