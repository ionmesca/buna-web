// Onboarding's fixtures: a household on its first session (nothing planned, nothing said), plus the
// three sources a first plan can draw from (the household's recipes, the shared catalog, web search).
// Every dish is fictional. Owned by the Onboarding package.
import type { FakeDb } from "../../src/backend/fake"
import { type SeededHousehold, seedHousehold } from "./index"

export interface Dish {
	title: string
	ingredients: string[]
	/** BIG_9 families, as the backend tags them from the ingredients. */
	allergens?: string[]
}

/** Three dinners anyone may eat, each with groceries of its own. */
export const SAFE_DISHES: Dish[] = [
	{ title: "Chickpea curry", ingredients: ["400 g chickpeas", "1 onion", "200 g spinach"] },
	{ title: "Baked potatoes", ingredients: ["4 potatoes", "100 g kale"] },
	{ title: "Vegetable rice", ingredients: ["300 g rice", "1 courgette"] },
]

/** Dishes a Keep off pick must keep out: one by its enum, one only by its ingredient words. */
export const PEANUT_NOODLES: Dish = {
	title: "Peanut noodles",
	ingredients: ["200 g noodles", "3 tbsp peanut butter"],
	allergens: ["peanut", "wheat"],
}
export const SQUID_STEW: Dish = {
	title: "Squid stew",
	ingredients: ["500 g squid", "4 tomatoes"],
}

/** The fictional household with no meals and no chat yet: what a claimed owner meets. */
export function seedFirstSession(db: FakeDb): SeededHousehold {
	return seedHousehold(db)
}

/** Approved catalog dinners on this instance (test data only, never on a real backend). */
export function seedCatalog(db: FakeDb, dishes: Dish[]): void {
	for (const dish of dishes)
		db.insert("catalogEntries", {
			title: dish.title,
			status: "approved",
			mealType: "dinner",
			sourceUrl: `https://recipes.example.test/${dish.title.toLowerCase().replaceAll(" ", "-")}`,
			ingredients: dish.ingredients.map((raw) => ({ raw })),
			allergens: dish.allergens ?? [],
		})
}

/** Recipes the household brought (an import, saved). */
export function seedHouseholdRecipes(db: FakeDb, dishes: Dish[]): string[] {
	return dishes.map((dish) =>
		db.insert("recipes", {
			title: dish.title,
			slug: dish.title.toLowerCase().replaceAll(" ", "-"),
			ingredients: dish.ingredients.map((raw) => ({ raw })),
			allergens: dish.allergens ?? [],
		}),
	)
}

/** Turns the agent's web search on (the preview has a search key; a fresh local backend does not). */
export function enableWebSearch(db: FakeDb): void {
	// Settings' registered preflight fake (S10) reads its one agentPreflight row.
	db.insert("agentPreflight", { webSearch: { configured: true } })
}
