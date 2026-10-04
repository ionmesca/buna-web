import { expect, type Page, test } from "@playwright/test"

// S4 acceptance: Shopping reached only by deep link and seeded state, never by clicking through the
// shell. Two journeys from the plan: add, check, clear and Undo; and a pantry staple moved to the
// list and back with Undo. Each creates what it changes under a unique name and leaves the list as
// it found it, so the seeded lane stays shared.
//
// Lanes: the seeded lane once S1's sign-in lands; until then the fake build (VITE_FAKE_BACKEND=1
// VITE_E2E=1, docs/decisions/2026-10-04-p1-e2e-lane.md). The pantry notice needs planned meals that
// lean on a staple, which the seeded lane gets from the plan's own sync; a run with no notice says
// so instead of passing quietly (see docs/decisions/2026-10-04-s4-seed.md).

function watchErrors(page: Page) {
	const errors: string[] = []
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text())
	})
	page.on("pageerror", (error) => errors.push(error.message))
	return errors
}

const unique = (name: string) => `${name} ${Date.now().toString(36)}`
const toast = (page: Page, message: string) => page.getByText(message, { exact: true })
/** The Undo on one toast: an earlier toast may still be showing its own. */
const undo = (page: Page, message: string) =>
	page.getByRole("dialog", { name: message }).getByRole("button", { name: "Undo" }).click()
/** A list row (not a pantry chip of the same name): rows carry their line id. */
const line = (page: Page, name: string) =>
	page.getByRole("button", { name: new RegExp(`^${name}(,|$)`) }).and(page.locator("[data-line]"))

async function removeLine(page: Page, name: string) {
	await line(page, name).click({ button: "right" })
	await page.getByRole("menuitem", { name: "Remove" }).click()
	await expect(line(page, name)).toHaveCount(0)
}

test("add, check, clear and Undo", async ({ page }) => {
	const errors = watchErrors(page)
	const name = unique("Oat milk")
	await page.goto("/shopping?sheet=add-item")
	const sheet = page.getByRole("dialog", { name: "Add item" })
	await sheet.getByRole("textbox", { name: "Item" }).fill(name)
	await sheet.getByRole("button", { name: "Add", exact: true }).click()
	await expect(toast(page, `Added ${name}`)).toBeVisible()
	await expect(sheet).toBeHidden()
	// The sheet's deep link is spent once it closes, so a reload does not reopen it.
	await expect(page).not.toHaveURL(/sheet=/)

	const row = line(page, name)
	await expect(row).toHaveAttribute("aria-pressed", "false")
	await row.click()
	await expect(row).toHaveAttribute("aria-pressed", "true")

	const clear = page.getByRole("button", { name: /^Clear \d+ checked items?$/ })
	const cleared = Number((await clear.getAttribute("aria-label"))?.match(/\d+/)?.[0])
	await clear.click()
	const summary = `Cleared ${cleared} ${cleared === 1 ? "item" : "items"}`
	await expect(toast(page, summary)).toBeVisible()
	await expect(row).toHaveCount(0)

	await undo(page, summary)
	await expect(row).toHaveAttribute("aria-pressed", "true")
	await expect(page.getByRole("button", { name: `Clear ${cleared} checked items` })).toBeVisible()

	await removeLine(page, name)
	expect(errors).toEqual([])
})

test("a pantry staple moves to the list, and Undo puts it back", async ({ page }) => {
	const errors = watchErrors(page)
	await page.goto("/shopping")
	await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible()
	const panel = page.getByRole("region", { name: "Already in your pantry" })
	test.skip(
		(await panel.count()) === 0,
		"No pantry notice on this lane: no planned meal leans on a staple yet",
	)
	const chip = panel.getByRole("listitem").first().getByRole("button")
	const staple = (await chip.textContent())?.trim() ?? ""
	expect(staple).not.toBe("")
	const before = await line(page, staple).count()

	await chip.click()
	const summary = `Moved ${staple} to your list`
	await expect(toast(page, summary)).toBeVisible()
	await expect(panel.getByRole("button", { name: staple, exact: true })).toHaveCount(0)
	await expect(line(page, staple)).toHaveCount(before + 1)

	await undo(page, summary)
	await expect(panel.getByRole("button", { name: staple, exact: true })).toBeVisible()
	await expect(line(page, staple)).toHaveCount(before)
	expect(errors).toEqual([])
})
