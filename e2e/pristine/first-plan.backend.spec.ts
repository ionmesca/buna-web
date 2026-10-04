/**
 * Plan 1.7a, backend half: the first plan on an EMPTY instance, on a brand-new local backend with
 * the fake model and no web-search key. Drives the backend functions the onboarding screens call
 * (S2 owns the UI journey; this proves the path under it) and checks what a person would then see:
 * each accepted dinner on its card's date, planned, and every dinner's groceries on Shopping under
 * that dinner's name.
 *
 *   branch 3  nothing at all: the first-plan step offers no cards and no web search, so the person
 *             brings recipes (fake imports, reviewed and saved)
 *   branch 1  with recipes in the household: cards, accepted one by one, become the plan
 *   catalog   branch 1 from the shared catalog (fictional entries ingested on this local backend
 *             only): an excluded allergen, and separately an excluded ingredient, keep a dish out
 *
 * Backend only (no page), so it runs once, in the desktop project.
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
type Slot = {
	date: string
	mealType: string
	status: string
	recipeId?: string
	recipe?: { title: string }
}
type ShoppingItem = {
	name: string
	recipeSources?: Array<{ recipeId: string; recipeTitle: string }>
}

/** The backend's word for a planned dinner (native and web show it as "Planned"). */
const PLANNED = "accepted"

async function acceptAll(session: Session, cards: Card[]) {
	// Sequential and awaited, as the onboarding screen does it: one failed accept stays offered.
	for (const card of cards) {
		await session.mutation("agent/proposals:acceptRecommendation", { recommendationId: card.id })
	}
}

/** Each card's dinner as the Plan shows it: date, dish, status. */
async function expectPlanned(session: Session, cards: Card[]) {
	const dates = cards.map((card) => card.date).sort()
	const calendar = await session.query<{ slots: Slot[] }>("mealSlots:listUpcomingCalendar", {
		from: dates[0],
		to: dates.at(-1),
	})
	const seen = calendar.slots
		.filter((slot) => slot.mealType === "dinner")
		.map((slot) => ({
			date: slot.date,
			recipeId: slot.recipeId,
			title: slot.recipe?.title,
			status: slot.status,
		}))
	const expected = cards.map((card) => ({
		date: card.date,
		recipeId: card.recipeId,
		title: card.title,
		status: PLANNED,
	}))
	const byDate = (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date)
	expect(seen.sort(byDate)).toEqual(expected.sort(byDate))
}

/**
 * Shopping as a person reads it: every dinner's own groceries, each under that dinner's name. The
 * list fills right after the accepts (the sync may run just after the write), so it is polled.
 */
async function expectGroceries(session: Session, groceries: Record<string, string[]>) {
	const byDinner = async () => {
		const list = await session.query<{ items: ShoppingItem[] } | null>(
			"shoppingLists:getActiveListByHousehold",
			{},
		)
		const rows: Record<string, string[]> = {}
		for (const item of list?.items ?? []) {
			for (const source of item.recipeSources ?? []) {
				rows[source.recipeTitle] = [...(rows[source.recipeTitle] ?? []), item.name.toLowerCase()]
			}
		}
		return rows
	}
	await expect
		.poll(byDinner, { timeout: 15_000 })
		.toEqual(
			Object.fromEntries(
				Object.entries(groceries).map(([title, names]) => [
					title,
					expect.arrayContaining(names.map((name) => expect.stringContaining(name))),
				]),
			),
		)
}

test("an empty instance: bring three recipes, then plan the next three days", async ({
	pristine,
}) => {
	const session = await claimAndSignIn(pristine)
	// The three days, fixed once so a run that crosses midnight UTC still compares like with like.
	const days = [0, 1, 2].map((offset) => utcDate(offset))
	expect(await session.query("selfHost:instanceStatus")).toEqual({
		claimed: true,
		isInstanceOwner: true,
		edition: "self_host",
	})

	// Branch 3: nothing to plan from, and no web search to find recipes with.
	const empty = await session.mutation<Turn>("agent/onboarding:submitStructuredTurn", {
		headcount: 3,
		horizonDays: 3,
		fromDate: days[0],
	})
	expect(empty.results).toEqual([])
	const preflight = await session.query<{ webSearch: { configured: boolean } }>(
		"agent/preflight:getAgentPreflight",
	)
	expect(preflight.webSearch.configured).toBe(false)

	// Three recipes the person brings, no grocery shared between them.
	const recipes = {
		"Lemon rice": ["300 g basmati rice", "2 lemons"],
		"Green bean stew": ["400 g green beans", "2 leeks"],
		"Tomato orzo": ["250 g orzo", "4 tomatoes"],
	}
	const imported: Record<string, string> = {}
	for (const [title, ingredients] of Object.entries(recipes)) {
		imported[title] = (await importAndSave(session, title, ingredients)).recipeId
	}

	// Branch 1 with household recipes: one card per day, each the recipe the person brought.
	const turn = await session.mutation<Turn>("agent/onboarding:submitStructuredTurn", {
		headcount: 3,
		horizonDays: 3,
		fromDate: days[0],
	})
	expect(Object.fromEntries(turn.results.map((card) => [card.title, card.recipeId]))).toEqual(
		imported,
	)
	expect(turn.results.map((card) => card.date).sort()).toEqual(days)

	await acceptAll(session, turn.results)
	await expectPlanned(session, turn.results)
	await expectGroceries(session, {
		"Lemon rice": ["basmati rice", "lemon"],
		"Green bean stew": ["green bean", "leek"],
		"Tomato orzo": ["orzo", "tomato"],
	})
})

/** A fictional catalog entry with the ingredients given; allergens are computed on ingest. */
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

/** Three dinners anyone may eat, each with a grocery of its own. */
const SAFE = [
	entry("Chickpea curry", ["400 g chickpeas", "1 onion", "2 tsp curry powder", "200 g spinach"]),
	entry("Baked potatoes", ["4 potatoes", "1 tbsp olive oil", "100 g kale", "1 tsp salt"]),
	entry("Vegetable rice", ["300 g rice", "1 pepper", "1 courgette", "1 tsp salt"]),
]
const SAFE_GROCERIES = {
	"Chickpea curry": ["chickpea"],
	"Baked potatoes": ["potato"],
	"Vegetable rice": ["courgette"],
}

/** Ingest the catalog, ask for four dinners with `exclude`, accept, and check what lands. */
async function planFromCatalog(
	pristine: "pristine",
	extra: ReturnType<typeof entry>,
	exclude: { excludeAllergens?: string[]; excludeIngredients?: string[] },
) {
	const session = await claimAndSignIn(pristine)
	const ingested = adminRun<{ approved: number }>(pristine, "catalog:ingest", {
		entries: [extra, ...SAFE],
	})
	expect(ingested.approved).toBe(4)

	// Four dinners asked for, three safe ones exist: the excluded dish must not fill the gap.
	const turn = await session.mutation<Turn>("agent/onboarding:submitStructuredTurn", {
		headcount: 3,
		horizonDays: 4,
		fromDate: utcDate(0),
		...exclude,
	})
	expect(turn.results.map((card) => card.title).sort()).toEqual(Object.keys(SAFE_GROCERIES).sort())
	await acceptAll(session, turn.results)
	await expectPlanned(session, turn.results)
	await expectGroceries(session, SAFE_GROCERIES)
}

test("catalog dinners: an excluded allergen keeps its dish out of the first plan", async ({
	pristine,
}) => {
	// Only the allergen filter can catch this: no ingredient is excluded, and the entry's declared
	// allergens are empty, so the dish is caught by the allergen the backend computes from its
	// ingredients.
	await planFromCatalog(
		pristine,
		entry("Satay noodles", ["200 g noodles", "3 tbsp peanut butter", "1 lime", "1 carrot"]),
		{ excludeAllergens: ["peanut"] },
	)
})

test("catalog dinners: an excluded ingredient keeps its dish out of the first plan", async ({
	pristine,
}) => {
	// Only the ingredient filter can catch this: mushrooms are no allergen, and none is excluded.
	await planFromCatalog(
		pristine,
		entry("Mushroom risotto", ["300 g arborio rice", "250 g mushrooms", "1 onion", "1 lemon"]),
		{ excludeIngredients: ["mushroom"] },
	)
})
