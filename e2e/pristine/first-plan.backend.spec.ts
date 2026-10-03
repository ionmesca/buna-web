/**
 * Plan 1.7a, backend half: the first plan on an EMPTY instance, on a brand-new local backend with
 * the fake model and no web-search key. Drives the backend functions the onboarding screens call
 * (S2 owns the UI journey; this proves the path under it):
 *
 *   branch 3  nothing at all: the first-plan step offers no cards and no web search, so the person
 *             brings recipes (fake imports, reviewed and saved)
 *   branch 1  with recipes in the household: cards, accepted one by one, become the plan, and the
 *             plan's ingredients reach Shopping
 *   catalog   branch 1 from the shared catalog (fictional entries ingested on this local backend
 *             only), honouring an excluded allergen
 */
import {
	adminRun,
	claimAndSignIn,
	importAndSave,
	type Session,
	utcDate,
} from "../support/backend.ts"
import { expect, test } from "../support/pristine.ts"

type Card = { id: string; title: string; date: string; recipeId: string }
type Turn = { enabled: boolean; results: Card[] }
type Calendar = {
	slots: Array<{ date: string; mealType: string; status: string; recipeId?: string }>
}
type ShoppingList = { items: Array<{ name: string }> } | null

async function acceptAll(session: Session, cards: Card[]) {
	// Sequential and awaited, as the onboarding screen does it: one failed accept stays offered.
	for (const card of cards) {
		await session.mutation("agent/proposals:acceptRecommendation", { recommendationId: card.id })
	}
}

async function expectPlanAndShopping(session: Session, titles: string[]) {
	const calendar = await session.query<Calendar>("mealSlots:listUpcomingCalendar", {
		from: utcDate(0),
		to: utcDate(titles.length - 1),
	})
	const dinners = calendar.slots.filter((slot) => slot.mealType === "dinner")
	expect(dinners).toHaveLength(titles.length)
	expect(new Set(dinners.map((slot) => slot.date)).size).toBe(titles.length)
	const shopping = await session.query<ShoppingList>("shoppingLists:getActiveListByHousehold", {})
	expect(shopping?.items.length ?? 0).toBeGreaterThan(0)
}

test("an empty instance: bring three recipes, then plan the next three days", async ({
	pristine,
}) => {
	const session = await claimAndSignIn(pristine)
	expect(await session.query("selfHost:instanceStatus")).toEqual({
		claimed: true,
		isInstanceOwner: true,
		edition: "self_host",
	})

	// Branch 3: nothing to plan from, and no web search to find recipes with.
	const empty = await session.mutation<Turn>("agent/onboarding:submitStructuredTurn", {
		headcount: 3,
		horizonDays: 3,
		fromDate: utcDate(0),
	})
	expect(empty.results).toEqual([])
	const preflight = await session.query<{ webSearch: { configured: boolean } }>(
		"agent/preflight:getAgentPreflight",
	)
	expect(preflight.webSearch.configured).toBe(false)

	const titles = ["Lemon rice", "Green bean stew", "Tomato orzo"]
	for (const title of titles) await importAndSave(session, title)

	// Branch 1 with household recipes.
	const turn = await session.mutation<Turn>("agent/onboarding:submitStructuredTurn", {
		headcount: 3,
		horizonDays: 3,
		fromDate: utcDate(0),
	})
	expect(turn.results.map((card) => card.title).sort()).toEqual([...titles].sort())
	await acceptAll(session, turn.results)
	await expectPlanAndShopping(session, titles)
})

test("an instance with catalog dinners plans from them and leaves out an excluded allergen", async ({
	pristine,
}) => {
	const session = await claimAndSignIn(pristine)
	const entry = (title: string, ingredients: string[]) => ({
		title,
		sourceUrl: `https://recipes.example.test/${title.toLowerCase().replaceAll(" ", "-")}`,
		sourceName: "Example kitchen",
		attribution: "Fictional test recipe",
		thumbnailUrl: "https://images.example.test/dish.jpg",
		ingredients: ingredients.map((raw) => ({ raw })),
		steps: [{ text: "Prepare everything." }, { text: "Cook it." }, { text: "Serve it." }],
		times: { total: 30 },
		servings: 4,
		dietTags: [],
		allergens: [],
		mealType: "dinner",
		tier: "standard",
	})
	const ingested = adminRun<{ approved: number }>(pristine, "catalog:ingest", {
		entries: [
			entry("Satay noodles", ["200 g noodles", "3 tbsp peanut butter", "1 lime", "1 carrot"]),
			entry("Chickpea curry", [
				"400 g chickpeas",
				"1 onion",
				"400 ml coconut milk",
				"2 tsp curry powder",
			]),
			entry("Baked potatoes", ["4 potatoes", "1 tbsp olive oil", "1 tsp salt", "100 g spinach"]),
			entry("Vegetable rice", ["300 g rice", "1 pepper", "1 courgette", "1 tsp salt"]),
		],
	})
	expect(ingested.approved).toBe(4)

	// Four dinners asked for, three safe ones exist: the peanut dish must not fill the gap.
	const turn = await session.mutation<Turn>("agent/onboarding:submitStructuredTurn", {
		headcount: 3,
		horizonDays: 4,
		fromDate: utcDate(0),
		excludeAllergens: ["peanut"],
		excludeIngredients: ["peanut", "groundnut"],
	})
	const titles = turn.results.map((card) => card.title)
	expect([...titles].sort()).toEqual(["Baked potatoes", "Chickpea curry", "Vegetable rice"])
	await acceptAll(session, turn.results)
	await expectPlanAndShopping(session, titles)
})
