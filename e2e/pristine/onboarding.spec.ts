/**
 * The first session through its screens (S2), on a brand-new local backend with the fake model, on both
 * frames. The owner is claimed and signs in (S1's page); the gate sends them to "Who plans with you?":
 *
 *   own    Buna's own: who eats here, what they can't eat, dishes chosen, and the Plan and Shopping hold
 *          them; a dish with a food somebody can't eat is never on the table
 *   skip   Skip lands on Plan with nothing planned, and the session gate lets the owner stay
 *
 * Planning with an outside agent goes through the set-up tool, which the backend's own tests cover; its
 * screens are walked on the fake backend (src/domains/onboarding/ui/OnboardingScreen.browser.test.tsx).
 * Plan and Shopping are other packages' screens (S3, S4): what they will show is checked through the
 * same queries they read.
 */
import type { Page } from "@playwright/test"
import { adminRun, claimAndSignIn, type Session, TEST_OWNER, utcDate } from "../support/backend.ts"
import { expect, test } from "../support/pristine.ts"

// A fresh backend boots inside each test (the pristine fixture), so each test gets three minutes.
test.describe.configure({ timeout: 180_000 })

type Slot = { date: string; mealType: string; status: string; recipe?: { title: string } }
type ShoppingItem = { name: string; recipeSources?: Array<{ recipeTitle: string }> }

/** Sign in on S1's page and land where the gate sends a first session. */
async function openOnboarding(page: Page) {
	await page.goto("/sign-in")
	await page.getByLabel(/email/i).fill(TEST_OWNER.email)
	await page.getByLabel(/^password/i).fill(TEST_OWNER.password)
	await page.getByRole("button", { name: /sign in/i }).click()
	await expect(page).toHaveURL(/\/onboarding\/who$/, { timeout: 20_000 })
	await expect(page.getByRole("heading", { name: "Who plans with you?" })).toBeVisible()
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

test("Buna's own: two questions, two dishes, and the evenings are planned", async ({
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
	await openOnboarding(page)
	await page.getByRole("button", { name: /^Buna's own/ }).click()
	await page.getByRole("textbox", { name: "Who eats with you?" }).fill("Sam and Mia")
	await page.getByRole("button", { name: "Next", exact: true }).click()
	await page.getByRole("button", { name: "Mia", exact: true }).click()
	await page.getByRole("button", { name: "Nuts", exact: true }).click()
	await page.getByRole("button", { name: "Next", exact: true }).click()

	await expect(page.getByRole("heading", { name: "What would you all eat?" })).toBeVisible()
	await page.getByRole("button", { name: /^Chickpea curry/ }).click()
	await page.getByRole("button", { name: /^Baked potatoes/ }).click()
	await expect(page.getByRole("button", { name: /^Satay noodles/ })).toHaveCount(0)
	await page.getByRole("button", { name: "Plan with these" }).click()

	await expect(page.getByRole("heading", { name: "Your kitchen" })).toBeVisible()
	await expect(page.getByRole("button", { name: /^Mia/ })).toContainText("No nuts")
	await page.getByRole("button", { name: "See your plan" }).click()
	await expect(page).toHaveURL(/\/plan$/)

	expect(await plannedTitles(session)).toEqual(["Baked potatoes", "Chickpea curry"])
	await expect
		.poll(() => groceriesByDinner(session), { timeout: 15_000 })
		.toEqual({
			"Chickpea curry": expect.arrayContaining([expect.stringContaining("chickpea")]),
			"Baked potatoes": expect.arrayContaining([expect.stringContaining("potato")]),
		})
	// Said here, it reached the safety document every agent reads.
	const docs = await session.query<{ docs: Array<{ kind: string; content: string }> }>(
		"context/docs:read_context",
	)
	expect(docs.docs.find((doc) => doc.kind === "safety")?.content).toContain("Mia: no nuts")
})

test("Skip lands on an empty Plan, and the gate lets the owner stay", async ({
	page,
	pristine,
}) => {
	const session = await claimAndSignIn(pristine)
	await openOnboarding(page)
	await page.getByRole("button", { name: "Skip for now" }).click()
	await expect(page).toHaveURL(/\/plan$/)
	await page.reload()
	await expect(page).toHaveURL(/\/plan$/)
	expect(await plannedTitles(session)).toEqual([])
})
