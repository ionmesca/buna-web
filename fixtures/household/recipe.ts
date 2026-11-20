// Ana's Kitchen's recipes for the Read page (fictional): one full recipe with history, one photoless
// import still under review with no stated servings and its import note open, one archived. Plus a
// few pantry staples, so "still need" has something to match against. The Recipe package owns and grows this file.
import type { FakeDb } from "../../src/backend/fake"
import type { SeededHousehold } from "./index"

export interface SeededRecipes {
	stew: string
	soup: string
	risotto: string
}

const DAY = 86_400_000

export function seedRecipes(
	db: FakeDb,
	{ householdId }: SeededHousehold,
	now: number,
): SeededRecipes {
	const stew = db.insert("recipes", {
		householdId,
		slug: "lemony-chickpea-stew",
		title: "Lemony chickpea stew",
		imageUrl: "/art/plates/soup-lipline-onion.webp",
		servings: 4,
		times: { prep: 10, cook: 25, total: 35 },
		skillLevel: { level: "easy" },
		nutritionSummary: {
			perServing: {
				calories: 380,
				proteinG: 14.2,
				carbsG: 48,
				fatG: 12.5,
				saturatedFatG: 1.8,
				fiberG: 11,
				sugarG: 6.04,
				sodiumMg: 640.7,
			},
			confidence: "medium",
			source: "computed",
		},
		ingredients: [
			{ raw: "2 tbsp olive oil", name: "olive-oil", amount: 2, unit: "tbsp", category: "pantry" },
			{
				raw: "1 onion, diced",
				name: "onion",
				amount: 1,
				notes: "diced",
				category: "produce",
				unitKind: "count",
			},
			{
				raw: "3 garlic cloves",
				name: "garlic",
				amount: 3,
				unit: "cloves",
				category: "produce",
				unitKind: "count",
			},
			{
				raw: "2 cans chickpeas",
				name: "chickpeas",
				displayName: "Chickpeas",
				amount: 2,
				unit: "cans",
				notes: "drained and rinsed",
				category: "pantry",
			},
			{
				raw: "1 cup vegetable stock",
				name: "vegetable-stock",
				amount: 1,
				unit: "cup",
				amountCanonical: 240,
				unitCanonical: "ml",
				unitSystem: "us",
				unitKind: "volume",
				category: "pantry",
			},
			{
				raw: "200 g spinach",
				name: "spinach",
				amount: 200,
				unit: "g",
				unitSystem: "metric",
				unitKind: "mass",
				category: "produce",
			},
			{ raw: "1 lemon", name: "lemon", amount: 1, category: "produce", unitKind: "count" },
			{ raw: "Salt", name: "salt", category: "pantry" },
		],
		steps: [
			{
				text: "Warm the olive oil in a wide pot and soften the onion with a pinch of salt.",
				timerMinutes: 6,
				ingredientIndices: [0, 1, 7],
			},
			{
				text: "Add the garlic and stir for a minute, until it smells sweet.",
				ingredientIndices: [2],
			},
			{
				text: "Tip in the chickpeas and stock, then simmer until slightly thickened.",
				timers: [{ id: "simmer", label: "Simmer the stew", durationMinutes: 15 }],
				ingredientIndices: [3, 4],
			},
			{
				text: "Stir in the spinach until it wilts, then finish with lemon juice and zest.",
				ingredientIndices: [5, 6],
			},
		],
		tips: ["Mash a few chickpeas against the pot for a creamier stew."],
		source: { url: "https://example.com/lemony-chickpea-stew", label: "Weeknight Pantry" },
		sourceMeta: { platform: "blog" },
		timesMade: 3,
		lastMadeAt: now - 12 * DAY,
		feedbackSummary: { upCount: 2, downCount: 0 },
	})
	const soup = db.insert("recipes", {
		householdId,
		slug: "tomato-soup-with-toast",
		title: "Tomato soup with toast",
		importReadiness: "needs_review",
		times: { total: 40 },
		ingredients: [
			{ raw: "800 g tomatoes", name: "tomato", amount: 800, unit: "g", category: "produce" },
			{
				raw: "2 tbsp butter",
				name: "butter",
				amount: 2,
				unit: "tbsp",
				category: "dairy",
				amountEstimated: true,
			},
			{ raw: "4 slices bread", name: "bread", amount: 4, unit: "slices", category: "bakery" },
		],
		steps: [
			{ text: "Roast the tomatoes until they slump.", timerMinutes: 25 },
			{ text: "Blend with the butter and season. Toast the bread to serve alongside." },
		],
		source: { url: "https://www.instagram.com/p/example" },
		sourceMeta: { platform: "instagram", authorHandle: "@soupnights" },
		// The post named the ingredients and gave no method and no butter amount, so the import
		// wrote the steps, estimated the butter ("about 2 tbsp") and left its one note.
		importNotice: { kind: "steps_and_amounts_written" },
		timesMade: 0,
	})
	const risotto = db.insert("recipes", {
		householdId,
		slug: "mushroom-risotto",
		title: "Mushroom risotto",
		servings: 2,
		ingredients: [{ raw: "150 g rice", name: "arborio-rice", amount: 150, unit: "g" }],
		steps: [{ text: "Stir, and keep stirring." }],
		timesMade: 1,
		deletedAt: now - 3 * DAY,
	})
	db.insert("cookLogs", {
		recipeId: stew,
		eventType: "feedback",
		occurredAt: now - 12 * DAY,
		sentiment: "up",
		note: "Mia asked for seconds",
	})
	db.insert("cookLogs", {
		recipeId: stew,
		eventType: "manual",
		occurredAt: now - 30 * DAY,
		metadata: { sentiment: "up" },
	})
	db.insert("cookLogs", { recipeId: stew, eventType: "manual", occurredAt: now - 60 * DAY })
	for (const name of ["Olive oil", "Salt", "Garlic"])
		db.insert("pantryItems", {
			householdId,
			name: name.toLowerCase(),
			displayName: name,
			confidence: "staple",
		})
	return { stew, soup, risotto }
}
