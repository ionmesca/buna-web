import { expect, type Locator, type Page, test } from "@playwright/test"

// S8 acceptance: Chat and Ask, reached by deep link only, on seeded state with a fake model. It
// runs on the seeded lane (the local backend and scripts/fake-openai.ts) and, until sign-in lands,
// on a fake-backend build whose demo model answers instead (E2E_FAKE_BUILD=1). Every turn carries a
// unique suffix, so reruns and the phone project never collide with earlier writes.

const FAKE_BUILD = process.env.E2E_FAKE_BUILD === "1"

const suffix = () => Math.random().toString(36).slice(2, 8)
const field = (scope: Page | Locator) => scope.getByRole("textbox", { name: "Ask Buna" })
const conversation = (scope: Page | Locator) => scope.getByRole("list", { name: "Conversation" })

/** Sends a message from the composer and returns the rows that came after it. */
async function ask(scope: Page | Locator, message: string): Promise<Locator> {
	await field(scope).fill(message)
	await field(scope).press("Enter")
	await expect(field(scope)).toHaveValue("")
	const mine = conversation(scope).locator("li", { hasText: message })
	await expect(mine).toBeVisible()
	return mine.locator("xpath=following-sibling::li")
}

test("a turn: the reply brings its receipt, Undo puts it back, and a receipt opens only on a tap", async ({
	page,
}) => {
	await page.goto("/chat")
	const after = await ask(page, `Add lemons to the shopping list (${suffix()})`)
	await expect(after.getByText(/lemons/i).first()).toBeVisible()
	const undo = after.getByRole("button", { name: /^Undo/ })
	await expect(undo).toBeVisible()
	// The receipt never walks anywhere by itself (owner ruling): the room stays put until a tap.
	await expect(page).toHaveURL(/\/chat$/)
	await after
		.getByRole("button", { name: /lemons/i })
		.first()
		.click()
	await expect(page).toHaveURL(/\/shopping$/)
	await page.goBack()
	await expect(page).toHaveURL(/\/chat$/)

	await undo.click()
	await expect(after.getByRole("button", { name: "Undone", exact: true })).toBeDisabled()
	await expect(after.getByText("Reverted")).toBeVisible()
})

test("a heybuna.com recipe link in a reply opens the in-app Read page", async ({ page }) => {
	test.skip(
		!FAKE_BUILD,
		"The local lane's fake model never writes a link (scripts/fake-openai.ts); the demo model does",
	)
	await page.goto("/chat")
	const after = await ask(page, `Plan dinner for Friday (${suffix()})`)
	const link = after.getByRole("link", { name: "lentil curry" })
	await expect(link).toHaveAttribute("href", "/recipes/lentil-curry")
	await expect(link).not.toHaveAttribute("target", /.+/)
	const pages = page.context().pages().length
	await link.click()
	await expect(page).toHaveURL(/\/recipes\/lentil-curry$/)
	await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible()
	expect(page.context().pages()).toHaveLength(pages)
})

test("Ask opens over a room by deep link and by its button, with today's composer inside", async ({
	page,
	isMobile,
}) => {
	const frame = page.getByRole(isMobile ? "dialog" : "complementary", { name: "Ask Buna" })

	await page.goto("/plan?ask=1")
	await expect(field(frame)).toBeVisible()
	await frame.getByRole("button", { name: /^Close/ }).click()
	await expect(frame).toHaveCount(0)
	await expect(page).toHaveURL(/\/plan$/)

	await page.getByRole("button", { name: "Ask Buna", exact: true }).click()
	await expect(field(frame)).toBeVisible()
	const after = await ask(frame, `What is for dinner tonight (${suffix()})`)
	await expect(after.first()).toBeVisible()
})
