import { expect, type Page, test } from "@playwright/test"

// S6 Read journeys on the seeded lane (e2e/seed/recipe.ts): the deep link by slug, amounts under
// both unit systems, and Mark as cooked counting one cook, once, after a reload. Desktop opens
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

/** "Cooked 3 times", the heading that closes the page. */
async function timesMade(page: Page): Promise<number> {
	const line = await page.getByRole("heading", { name: /^Cooked \d+ times?/ }).textContent()
	const count = Number(line?.match(/^Cooked (\d+)/)?.[1])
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

test("Mark as cooked from the menu writes one cook log", async ({ page }) => {
	await open(page)
	const before = await timesMade(page)
	await page.getByRole("button", { name: "Recipe actions" }).click()
	await expect(choice(page, "Share recipe")).toBeVisible()
	await choice(page, "Mark as cooked").click()
	await expect(page.getByText("Marked as cooked")).toBeVisible()
	await expect(page.getByRole("heading", { name: `Cooked ${before + 1} times` })).toBeAttached()
	await expect(page.getByText("Last time today")).toBeAttached()
	await page.reload()
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
	expect(await timesMade(page)).toBe(before + 1)
})

test("the Read menu is the Library card's menu: Want to Try and Add to collection are there", async ({
	page,
}) => {
	// The Library makes sure Want to Try exists (native does it on appear); then read a recipe.
	await page.goto("/library")
	await expect(page.getByText("Want to Try").first()).toBeVisible()
	await open(page)
	await page.getByRole("button", { name: "Recipe actions" }).click()
	await expect(choice(page, /^(Add to|In) Want to Try$/)).toBeVisible()
	await choice(page, "Add to collection").click()
	const picker = page.getByRole("dialog", { name: "Add to collection" })
	await expect(picker.getByText("Lemony chickpea stew")).toBeVisible()
	await page.keyboard.press("Escape")
	await expect(picker).toHaveCount(0)
})

test("a slug the household doesn't have is not found, with a way back", async ({ page }) => {
	await page.goto("/recipes/no-such-recipe-anywhere")
	await expect(page.getByText("This recipe isn't here")).toBeVisible()
	const back = phone(page) ? "Back to Library" : "Close"
	await page.getByRole("button", { name: back, exact: true }).click()
	await expect(page).toHaveURL(/\/library$/)
})

/** The phone opens a meal's recipe as its own page; the desktop reads it beside the list. */
const phone = (page: Page) => (page.viewportSize()?.width ?? 0) < 700

async function readFromPlan(page: Page, row: RegExp, title: string) {
	await page.goto("/plan")
	await page.getByRole("link", { name: row }).click()
	await expect(page).toHaveURL(phone(page) ? /\/recipes\/[^/?]+\?slot=/ : /\/plan\?read=/)
	await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible()
	// The heading shows from the meal's row at once; the menu means the recipe itself has loaded.
	await expect(page.getByRole("button", { name: "Recipe actions" })).toBeVisible()
}

const toast = (page: Page, message: string) =>
	page.locator("[data-slot=toast-region]").getByRole("listitem").filter({ hasText: message })

test("from a plan meal the menu offers the meal's verbs; a suggestion's Add to plan plans it", async ({
	page,
}) => {
	await readFromPlan(page, /^Lentil and squash soup, /, "Lentil and squash soup")
	await page.getByRole("button", { name: "Recipe actions" }).click()
	await expect(choice(page, "Skip this meal")).toBeVisible()
	// The meal counts through its slot: one Mark as cooked, the meal's, and no second one.
	await expect(choice(page, "Mark as cooked")).toHaveCount(1)
	await page.keyboard.press("Escape")

	// The agent's suggestion for tomorrow: its page's primary keeps it on the plan, and Undo takes
	// it back (the seeded lane is shared, so the journey leaves the suggestion as it found it).
	await readFromPlan(page, /^Miso glazed salmon, Tomorrow/, "Miso glazed salmon")
	await page.getByRole("button", { name: "Add to plan" }).click()
	await expect(toast(page, "Added to plan")).toBeVisible()
	await expect(page.getByRole("button", { name: "Add to plan" })).toHaveCount(0)
	await toast(page, "Added to plan").getByRole("button", { name: "Undo" }).click()
	await expect(page.getByRole("button", { name: "Add to plan" })).toBeVisible()
})

test("Add to plan from a recipe's Read page opens Plan's sheet with it chosen, and puts it there", async ({
	page,
}) => {
	await open(page)
	await page.getByRole("button", { name: "Recipe actions" }).click()
	await choice(page, "Add to plan").click()
	// The sheet reads the recipe by its id, never the slug the page was opened by.
	await expect(page).toHaveURL(/\/plan\?sheet=add-meal&recipe=(?!lemony)[^&]+$/)
	const sheet = page.getByTestId("add-meal-sheet")
	await expect(sheet.getByText("Lemony chickpea stew")).toBeVisible()
	await expect(sheet.getByRole("button", { name: /^Day: / })).toBeVisible()
	await sheet.getByRole("button", { name: /^Meal type: / }).click()
	await sheet.getByRole("button", { name: "Snack", exact: true }).click()
	await sheet.getByRole("button", { name: "Add to plan" }).click()
	const added = page
		.locator("[data-slot=toast-region]")
		.getByRole("listitem")
		.filter({
			hasText: /^Added to /,
		})
	await expect(added).toBeVisible()
	await expect(sheet).toHaveCount(0)
	// The seeded lane is shared: Undo takes it back off the plan.
	await added.getByRole("button", { name: "Undo" }).click()
	await expect(toast(page, "Undone")).toBeVisible()
})

test("beside Plan's list, opening the add-meal sheet keeps the Read pane", async ({ page }) => {
	test.skip(phone(page), "the pane is a desktop place")
	await readFromPlan(page, /^Lentil and squash soup, /, "Lentil and squash soup")
	// The + sheet's tile runs open_add_meal (Plan's own Add buttons merge into the Plan's search).
	await page.getByRole("button", { name: "Add or ask" }).click()
	await page.locator("[data-shell=plus]").getByRole("button", { name: "Add a meal" }).click()
	await expect(page.getByTestId("add-meal-sheet")).toBeVisible()
	await expect(page).toHaveURL(/[?&]read=/)
	await page.keyboard.press("Escape")
	await expect(page.getByTestId("add-meal-sheet")).toHaveCount(0)
	await expect(page).toHaveURL(/[?&]read=/)
	await expect(
		page.getByRole("heading", { level: 1, name: "Lentil and squash soup" }),
	).toBeVisible()
})

test("Swap on a meal's Read page chooses among the agent's alternatives, and the page follows", async ({
	page,
}) => {
	await readFromPlan(page, /^Miso glazed salmon, Tomorrow/, "Miso glazed salmon")
	await page.getByRole("button", { name: "Swap this meal" }).click()
	const drawer = page.getByTestId("swap-drawer")
	await drawer.getByRole("button", { name: /Crispy tofu bowl/ }).click()
	await expect(page.getByRole("heading", { level: 1, name: "Crispy tofu bowl" })).toBeVisible()
	await expect(page).toHaveURL(phone(page) ? /\/recipes\/[^/?]+\?.*slot=/ : /\/plan\?read=/)
	// Undo puts the suggestion back, as the seeded lane expects it.
	await toast(page, "Updated shopping list").getByRole("button", { name: "Undo" }).click()
	// Leaving before the undo lands would cut it off: wait for its own acknowledgement.
	await expect(toast(page, "Undone")).toBeVisible()
	await page.goto("/plan")
	await expect(
		page.getByRole("link", { name: /^Miso glazed salmon, Tomorrow, Dinner, Suggested$/ }),
	).toBeVisible()
})

test("C opens Cook on a Read, from the Library and from a plan meal", async ({ page }) => {
	await open(page)
	// Single letters are a desktop accelerator; the phone has the bar's Cook.
	if (phone(page)) await page.getByRole("button", { name: "Start cooking" }).click()
	else await page.keyboard.press("c")
	await expect(page).toHaveURL(/\/recipes\/[^/]+\/cook/)
	await expect(page.getByText(/Warm the olive oil/).first()).toBeVisible()
	if (phone(page)) return
	await readFromPlan(page, /^Lentil and squash soup, /, "Lentil and squash soup")
	await page.keyboard.press("c")
	await expect(page).toHaveURL(/\/recipes\/[^/]+\/cook\?slot=/)
})
