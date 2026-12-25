/**
 * Plan 1.7a through the onboarding screens (S2), on a brand-new local backend with the fake model
 * and no web-search key, on both frames. The owner is claimed and signed in (S1's sign-in page),
 * then each test opens onboarding by deep link:
 *
 *   empty     nothing to plan from: name the table, keep peanuts off, "Import a few recipes" with no
 *             web-search door, three recipes brought (fake imports, saved), then "Plan my meals"
 *             plans the three cards, and the house list shows each dinner's groceries
 *   catalog   with catalog dinners: the dish with what the table keeps off is never offered
 *   skip      Skip lands on Plan with nothing planned, and the session gate lets the owner stay
 *
 * Plan and Shopping are other packages' screens (S3, S4); what they will show is checked through
 * the same queries they read, so this spec stands on S2's surface alone.
 */
import type { Page } from "@playwright/test"
import {
	adminRun,
	claimAndSignIn,
	importAndSave,
	type Session,
	TEST_OWNER,
	utcDate,
} from "../support/backend.ts"
import { expect, test } from "../support/pristine.ts"

// A fresh backend boots inside each test (the pristine fixture), and the empty journey imports three
// recipes on the fake model, so each test gets three minutes.
test.describe.configure({ timeout: 180_000 })

type Slot = { date: string; mealType: string; status: string; recipe?: { title: string } }
type ShoppingItem = { name: string; recipeSources?: Array<{ recipeTitle: string }> }

/** Sign in on S1's page, land where the gate sends a first session, then open `step` by deep link. */
async function openOnboarding(page: Page, step: string) {
	await page.goto("/sign-in")
	await page.getByLabel(/email/i).fill(TEST_OWNER.email)
	await page.getByLabel(/^password/i).fill(TEST_OWNER.password)
	await page.getByRole("button", { name: /sign in/i }).click()
	// The gate sends a claimed owner on their first session to Welcome; let it land (its room
	// loaded) before opening another step, so no navigation is cut off mid-load.
	await expect(page).toHaveURL(/\/onboarding\/welcome$/, { timeout: 20_000 })
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
	if (step !== "welcome") await page.goto(`/onboarding/${step}`)
}

async function nameTheTable(page: Page, sentence: string) {
	await page.getByRole("textbox", { name: "Tell Buna who's at the table" }).fill(sentence)
	await page.getByRole("button", { name: "Send" }).click()
}

/** The dinners planned over the next three days, by title, as the Plan reads them. */
async function plannedTitles(session: Session) {
	const calendar = await session.query<{ slots: Slot[] }>("mealSlots:listUpcomingCalendar", {
		from: utcDate(-1),
		to: utcDate(3),
	})
	return calendar.slots
		.filter((slot) => slot.mealType === "dinner" && slot.status === "accepted")
		.map((slot) => slot.recipe?.title)
		.sort()
}

/** Shopping as a person reads it: each dinner's groceries under that dinner's name. */
async function groceriesByDinner(session: Session) {
	const list = await session.query<{ items: ShoppingItem[] } | null>(
		"shoppingLists:getActiveListByHousehold",
		{},
	)
	const rows: Record<string, string[]> = {}
	for (const item of list?.items ?? [])
		for (const source of item.recipeSources ?? [])
			rows[source.recipeTitle] = [...(rows[source.recipeTitle] ?? []), item.name.toLowerCase()]
	return rows
}

test("an empty instance: bring three recipes, then Plan my meals plans three dinners", async ({
	page,
	pristine,
}) => {
	const session = await claimAndSignIn(pristine)
	await openOnboarding(page, "welcome")
	await page.getByRole("button", { name: "Plan my meals" }).click()
	await nameTheTable(page, "Me and Sam. Sam’s late on Thursdays")
	await expect(page.getByRole("heading", { name: "Cooking for two" })).toBeVisible()
	await page.getByRole("button", { name: "Peanuts" }).click()
	await page.getByRole("button", { name: "Looks right" }).click()

	// Branch 3: nothing to plan from, and no web search to find recipes with.
	await expect(page.getByRole("heading", { name: "Import a few recipes" })).toBeVisible()
	await expect(page.getByRole("button", { name: "Let Buna find some" })).toHaveCount(0)
	const recipes = {
		"Lemon rice": ["300 g basmati rice", "2 lemons"],
		"Green bean stew": ["400 g green beans", "2 leeks"],
		"Tomato orzo": ["250 g orzo", "4 tomatoes"],
	}
	// The same import and save the Library's review makes (S5 owns that screen).
	for (const [title, ingredients] of Object.entries(recipes))
		await importAndSave(session, title, ingredients)

	// The step notices the recipes live; its first plan offers all three.
	await page.getByRole("button", { name: "Plan my meals" }).click()
	const cards = page.getByRole("list", { name: "Suggested dinners" })
	for (const title of Object.keys(recipes)) await expect(cards.getByText(title)).toBeVisible()
	await page.getByRole("button", { name: "Plan my meals" }).click()

	await expect(page.getByRole("heading", { name: "One list for the house" })).toBeVisible()
	const groceries = page.getByRole("list", { name: "Groceries" })
	for (const name of ["basmati rice", "green bean", "orzo"])
		await expect(groceries.getByText(name, { exact: false }).first()).toBeVisible()
	await page.getByRole("button", { name: "See my plan" }).click()
	await expect(page).toHaveURL(/\/plan$/)

	expect(await plannedTitles(session)).toEqual(Object.keys(recipes).sort())
	await expect
		.poll(() => groceriesByDinner(session), { timeout: 15_000 })
		.toEqual({
			"Lemon rice": expect.arrayContaining([expect.stringContaining("basmati rice")]),
			"Green bean stew": expect.arrayContaining([expect.stringContaining("green bean")]),
			"Tomato orzo": expect.arrayContaining([expect.stringContaining("orzo")]),
		})
	// The table's Keep off reached the safety document in the words that arm the allergen floor.
	const docs = await session.query<{ docs: Array<{ kind: string; content: string }> }>(
		"context/docs:read_context",
	)
	expect(docs.docs.find((doc) => doc.kind === "safety")?.content).toContain("Household: no peanuts")
})

/** A fictional catalog entry (allergens are computed on ingest, from the ingredients). */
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

test("catalog dinners: the dish with what the table keeps off is never offered", async ({
	page,
	pristine,
}) => {
	const session = await claimAndSignIn(pristine)
	const ingested = adminRun<{ approved: number }>(pristine, "catalog:ingest", {
		entries: [
			entry("Satay noodles", ["200 g noodles", "3 tbsp peanut butter", "1 lime", "1 carrot"]),
			entry("Chickpea curry", ["400 g chickpeas", "1 onion", "200 g spinach"]),
			entry("Baked potatoes", ["4 potatoes", "1 tbsp olive oil", "100 g kale"]),
			entry("Vegetable rice", ["300 g rice", "1 pepper", "1 courgette"]),
		],
	})
	expect(ingested.approved).toBe(4)
	await openOnboarding(page, "table")
	await nameTheTable(page, "Me, Sam and Mia")
	await page.getByRole("button", { name: "Peanuts" }).click()
	await page.getByRole("button", { name: "Looks right" }).click()

	await expect(page.getByText("Nothing with peanuts")).toBeVisible()
	const cards = page.getByRole("list", { name: "Suggested dinners" })
	await expect(cards.getByText("Baked potatoes")).toBeVisible()
	await expect(cards.getByText("Satay noodles")).toHaveCount(0)
	await page.getByRole("button", { name: "Plan my meals" }).click()
	await expect(page.getByRole("heading", { name: "One list for the house" })).toBeVisible()
	expect(await plannedTitles(session)).not.toContain("Satay noodles")
})

test("Skip lands on an honest empty Plan, and the gate lets the owner stay", async ({
	page,
	pristine,
}) => {
	const session = await claimAndSignIn(pristine)
	await openOnboarding(page, "welcome")
	await page.getByRole("button", { name: "Skip for now" }).click()
	await expect(page).toHaveURL(/\/plan$/)
	await page.reload()
	await expect(page).toHaveURL(/\/plan$/)
	expect(await plannedTitles(session)).toEqual([])
})
