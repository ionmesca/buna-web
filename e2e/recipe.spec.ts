import { expect, type Page, test } from "@playwright/test"

// S6 Read journeys on the seeded lane (e2e/seed/recipe.ts): the deep link by slug, amounts under
// both unit systems, and Mark as made counting one cook, once, after a reload. Desktop opens
// anchored menus, the phone opens drawers; the helpers take either.

const STEW = "/recipes/lemony-chickpea-stew"

async function open(page: Page, path = STEW) {
	await page.goto(path)
	await expect(page.getByRole("heading", { level: 1, name: "Lemony chickpea stew" })).toBeVisible()
}

/** A row of the open menu: a menu item on the desktop, a drawer button on the phone. */
const choice = (page: Page, name: string | RegExp) =>
	page
		.getByRole("menuitem", { name })
		.or(page.getByRole("menuitemradio", { name }))
		.or(page.getByRole("dialog").getByRole("button", { name }))

/** An ingredient row by name and amount. Case-blind: the backend may resolve a taxonomy display
 *  name ("Vegetable Stock") over the seed's slug, and the page shows it as given, as native does. */
const ingredient = (page: Page, name: RegExp) =>
	page.getByRole("button", { name: new RegExp(name.source, "i") })

async function pickUnits(page: Page, label: "Original" | "Metric" | "US") {
	await page.getByRole("button", { name: /^Units, / }).click()
	await choice(page, new RegExp(`^${label}`)).click()
	await expect(page.getByRole("button", { name: `Units, ${label}` })).toBeVisible()
}

/** "Made 3 times" read off the household line (its spoken copy). */
async function timesMade(page: Page): Promise<number> {
	const line = await page
		.getByText(/^Made \d+ times?/)
		.first()
		.textContent()
	const count = Number(line?.match(/^Made (\d+)/)?.[1])
	if (!Number.isFinite(count)) throw new Error(`No household line: ${line}`)
	return count
}

test("amounts read as written, then under Metric and US", async ({ page }) => {
	await open(page)
	// The household's system is the default until this device picks; start from the recipe's own.
	await pickUnits(page, "Original")
	await expect(ingredient(page, /^Vegetable stock, 1 cup$/)).toBeVisible()
	await expect(ingredient(page, /^Spinach, 200 g$/)).toBeVisible()
	await pickUnits(page, "Metric")
	await expect(ingredient(page, /^Vegetable stock, 240 ml$/)).toBeVisible()
	await expect(ingredient(page, /^Olive oil, 2 tbsp$/)).toBeVisible()
	await pickUnits(page, "US")
	await expect(ingredient(page, /^Spinach, 7\.1 oz$/)).toBeVisible()
	await page.reload()
	// The lens is the device's: it survives the reload.
	await expect(page.getByRole("button", { name: "Units, US" })).toBeVisible()
})

test("Mark as made from the menu writes one cook log", async ({ page }) => {
	await open(page)
	const before = await timesMade(page)
	await page.getByRole("button", { name: "Recipe actions" }).click()
	await expect(choice(page, "Share recipe")).toBeVisible()
	await choice(page, "Mark as made").click()
	await expect(page.getByText("Marked as made")).toBeVisible()
	await expect(
		page.getByText(new RegExp(`^Made ${before + 1} times · last cooked today`)),
	).toBeAttached()
	await page.reload()
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
	expect(await timesMade(page)).toBe(before + 1)
})

test("a slug the household doesn't have is not found, with a way back", async ({ page }) => {
	await page.goto("/recipes/no-such-recipe-anywhere")
	await expect(page.getByText("We couldn't find that recipe.")).toBeVisible()
	await page.getByRole("button", { name: "Back to Library" }).click()
	await expect(page).toHaveURL(/\/library$/)
})

// Needs S3: the when-picker's write (`replace_slot`) and the meal read behind `?slot=`.
test.fixme("from a plan meal the menu leads with the meal's verbs; Add to plan plans it", () => {})
// Needs S7: `start_cook` declaring `shortcut {key: "c"}` (P1 routes C to it on a Read).
test.fixme("C opens Cook on a Read", () => {})
