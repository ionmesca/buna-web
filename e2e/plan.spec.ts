import { expect, type Page, test } from "@playwright/test"

// S3 journeys on the Plan, reached by deep link and seeded state (the household's Plan around
// today: fixtures/household/plan.ts on the fake lane, e2e/seed/plan.ts on the local backend lane).
// Every decision goes through the screen, as a person would; the copy is native's. The seeded lane
// keeps writes and both projects share it, so each journey ends with the toast's Undo, which puts
// the seeded meal back (and proves Undo).

const DAY = 86_400_000
const day = (offset: number) => new Date(Date.now() + offset * DAY).toLocaleDateString("en-CA")
const weekday = (offset: number) =>
	new Date(Date.now() + offset * DAY).toLocaleDateString("en-GB", { weekday: "long" })

async function visit(page: Page, path: string) {
	await page.goto(path)
	await expect(page.locator("[data-shell=desktop], [data-shell=mobile]")).toBeVisible()
	// An open sheet makes the page behind it inert, tabs included.
	if (!path.includes("sheet="))
		await expect(page.getByRole("tab", { name: /Upcoming/ })).toBeVisible()
}

/** The row's body: its accessible name is the folded "Title, day, meal, [dish], Status". */
const row = (page: Page, title: string) =>
	page.locator("[data-meal]").filter({ hasText: title }).first().locator("a, button").first()

/** The shared toast is a Base UI toast: a non-modal dialog named by its message, in its viewport. */
const toasts = (page: Page) => page.locator("[data-slot=toast-viewport]").getByRole("dialog")

/** Takes the last decision back with its toast's Undo. */
const undo = (page: Page, message: string) =>
	toasts(page).filter({ hasText: message }).getByRole("button", { name: "Undo" }).click()

const openMeal = (page: Page, title: string) =>
	page
		.getByRole("button", { name: `Meal options, ${title}`, exact: true })
		.first()
		.click()

test("adding a meal lands it with Undo, and Undo takes it away", async ({ page }) => {
	await visit(page, `/plan?sheet=add-meal&date=${day(5)}&slot=lunch`)
	const sheet = page.getByTestId("add-meal-sheet")
	await expect(sheet.getByRole("button", { name: `Day: ${weekday(5)}` })).toBeVisible()
	await sheet.getByRole("button", { name: "Add Beef ragu with pappardelle" }).click()
	const toast = toasts(page).filter({ hasText: `Added to ${weekday(5)} · Lunch` })
	await expect(toast).toBeVisible()
	await expect(row(page, "Beef ragu with pappardelle")).toHaveAccessibleName(/Lunch, Planned$/)
	await toast.getByRole("button", { name: "Undo" }).click()
	await expect(page.locator("[data-meal]").filter({ hasText: "Beef ragu" })).toHaveCount(0)
})

test("keeping the agent's suggestion puts it on the plan", async ({ page }) => {
	await visit(page, "/plan")
	await expect(row(page, "Miso glazed salmon")).toHaveAccessibleName(/Suggested$/)
	await openMeal(page, "Miso glazed salmon")
	await page.getByRole("button", { name: "Keep this meal" }).click()
	await expect(row(page, "Miso glazed salmon")).toHaveAccessibleName(/Tomorrow, Dinner, Planned$/)
	await undo(page, "On the plan")
	await expect(row(page, "Miso glazed salmon")).toHaveAccessibleName(/Suggested$/)
})

test("skipping tonight's dinner recedes it as skipped", async ({ page }) => {
	await visit(page, "/plan")
	await openMeal(page, "Lentil and squash soup")
	await page.getByRole("button", { name: "Skip this meal" }).click()
	await expect(row(page, "Lentil and squash soup")).toHaveAccessibleName(/Dinner, Skipped$/)
	await undo(page, "Skipped")
	await expect(row(page, "Lentil and squash soup")).toHaveAccessibleName(/Dinner, Planned$/)
})

test("a swap puts the chosen alternative on the plan", async ({ page }) => {
	await visit(page, "/plan")
	await openMeal(page, "Miso glazed salmon")
	await page.getByRole("button", { name: "Swap this meal" }).click()
	const drawer = page.getByTestId("swap-drawer")
	await expect(drawer.getByText("Instead of this meal")).toBeVisible()
	await expect(
		drawer.getByText("None of these? Skipping tells your agent to rethink this meal."),
	).toBeVisible()
	await drawer.getByRole("button", { name: /Crispy tofu bowl/ }).click()
	await expect(row(page, "Crispy tofu bowl")).toHaveAccessibleName(/Tomorrow, Dinner, Planned$/)
	await expect(page.locator("[data-meal]").filter({ hasText: "Miso glazed salmon" })).toHaveCount(0)
	await undo(page, "Shopping list updated")
	await expect(row(page, "Miso glazed salmon")).toHaveAccessibleName(/Suggested$/)
})

test("moving a meal to another day keeps it as it was, and Undo brings it back", async ({
	page,
}) => {
	await visit(page, "/plan")
	await openMeal(page, "Miso glazed salmon")
	await page.getByRole("button", { name: "Move to another day" }).click()
	const sheet = page.getByTestId("move-sheet")
	await expect(sheet.getByText("Move Miso glazed salmon")).toBeVisible()
	// Preset to where it is now, so there is nothing to move yet.
	await expect(sheet.getByRole("button", { name: "Move", exact: true })).toBeDisabled()
	await sheet.getByRole("button", { name: "Day: Tomorrow" }).click()
	await sheet.getByRole("button", { name: weekday(5), exact: true }).click()
	await sheet.getByRole("button", { name: "Move", exact: true }).click()
	const toast = toasts(page).filter({ hasText: `Moved to ${weekday(5)}` })
	await expect(toast).toBeVisible()
	await expect(row(page, "Miso glazed salmon")).toHaveAccessibleName(
		new RegExp(`${weekday(5)}, Dinner, Suggested$`),
	)
	await toast.getByRole("button", { name: "Undo" }).click()
	await expect(row(page, "Miso glazed salmon")).toHaveAccessibleName(/Tomorrow, Dinner, Suggested$/)
})

test("marking one dish of yesterday's dinner cooked asks how it was, and saves it for that dish", async ({
	page,
}) => {
	const failures: string[] = []
	page.on("console", (m) => m.type() === "error" && failures.push(m.text()))
	// Upcoming has meals, so yesterday's dinner is in History, where unmarked meals recede.
	await visit(page, "/plan?tab=history")
	await expect(row(page, "Roast chicken and potatoes")).toHaveAccessibleName(
		/Dinner, dish 1 of 2, Planned$/,
	)
	await openMeal(page, "Roast chicken and potatoes")
	const sheet = page.getByTestId("resolve-sheet")
	await expect(sheet.getByText("Did you make this?")).toBeVisible()
	await sheet.getByRole("button", { name: "I made it" }).click()
	await expect(sheet.getByText("How was it?")).toBeVisible()
	await sheet.getByRole("button", { name: "Liked it" }).click()
	await expect(sheet.getByRole("button", { name: "Liked it" })).toHaveAttribute(
		"aria-pressed",
		"true",
	)
	await sheet.getByRole("textbox", { name: "Note" }).fill("Crisp skin, keep the lemon")
	await sheet.getByRole("button", { name: "Save" }).click()
	await expect(sheet).toHaveCount(0)
	await expect(row(page, "Roast chicken and potatoes")).toHaveAccessibleName(/dish 1 of 2, Cooked$/)
	await expect(row(page, "Mexican red rice")).toHaveAccessibleName(/dish 2 of 2, Planned$/)
	// The cook says "Marked cooked" with Undo; the feedback is its own acknowledgement. A refused
	// save would replace that toast with its reason.
	await page.waitForTimeout(500)
	await expect(toasts(page)).toHaveCount(1)
	await expect(toasts(page)).toHaveAccessibleName("Marked cooked")
	expect(failures).toEqual([])
	await undo(page, "Marked cooked")
	await expect(row(page, "Roast chicken and potatoes")).toHaveAccessibleName(
		/dish 1 of 2, Planned$/,
	)
})

test("scrolling past an empty second week reaches the dinner in week three", async ({ page }) => {
	await visit(page, "/plan")
	const lamb = page.locator("[data-meal]").filter({ hasText: "Slow roast lamb shoulder" })
	await expect(page.getByTestId("plan-reach")).toBeAttached()
	for (let i = 0; i < 8 && (await lamb.count()) === 0; i++) {
		await page.getByTestId("plan-reach").scrollIntoViewIfNeeded()
		await page.waitForTimeout(400)
	}
	await expect(lamb).toBeVisible()
	await expect(row(page, "Slow roast lamb shoulder")).toHaveAccessibleName(
		/Slow roast lamb shoulder, \w{3} \d+ \w+, Dinner, Planned$/,
	)
})

test("Plan ahead opens Ask with the ask typed in, and sends nothing", async ({
	page,
	isMobile,
}) => {
	test.skip(isMobile, "the grid, and its Plan ahead, are desktop only")
	await visit(page, "/plan?view=grid")
	await page.getByRole("button", { name: "Plan ahead" }).first().click()
	await expect(page).toHaveURL(/[?&]ask=1/)
	const ask = page.getByRole("complementary", { name: "Ask Buna" })
	await expect(ask.getByRole("textbox", { name: "Ask Buna" })).toHaveValue("Plan the next few days")
	await expect(ask.getByRole("button", { name: "Send" })).toBeEnabled()
	await expect(
		ask.getByRole("list", { name: "Conversation" }).getByText("Plan the next few days"),
	).toHaveCount(0)
})
