// The Library on the seeded lane (S5), reached only by deep links: a told recipe through review to
// the Library under the person's title; a collection whose member is on the Library's last page; a
// collection's whole life with Undo; a search that finds recipes past page one; an import stopped
// and a failed one tried again. Every name a spec makes carries a unique suffix.
import { expect, type Page, test } from "@playwright/test"
import { LONG_SHELF, OLDEST_TITLE } from "./seed/library.ts"

const suffix = () => Date.now().toString(36)

async function openLibrary(page: Page, search = "") {
	await page.goto(`/library${search}`)
	await expect(page.getByText(/^Everything · \d+\+?$/)).toBeVisible()
}

test("a told recipe goes through review, the title is edited, and it lands in the Library", async ({
	page,
}) => {
	const title = `Buttered toast ${suffix()}`
	await openLibrary(page, "?sheet=import")
	await page.getByLabel("Link").fill("not a link")
	await page.getByRole("button", { name: "Import", exact: true }).click()
	await expect(page.getByText("That doesn't look like a link. Paste a recipe URL.")).toBeVisible()
	await page.getByRole("button", { name: "No link? Tell it to me" }).click()
	await page
		.getByLabel("The recipe")
		.fill(
			"Recipe name: Toast. Serves two. Ingredients: 2 slices bread; 1 tbsp butter. Toast the bread. Butter it.",
		)
	await page.getByRole("button", { name: "Import", exact: true }).click()
	const card = page.getByRole("button", { name: /^Review\./ }).first()
	await expect(card).toBeVisible({ timeout: 30_000 })
	await card.click()
	await page.getByLabel("Title").fill(title)
	await page.getByRole("button", { name: "Save" }).click()
	await expect(page.getByText("Recipe saved to your library")).toBeVisible()
	await page.getByRole("searchbox").fill(title)
	await expect(page.getByRole("link", { name: new RegExp(title) })).toBeVisible()
})

test("a collection deep link shows a member from past the Library's first page", async ({
	page,
}) => {
	await openLibrary(page)
	await page
		.getByRole("link", { name: new RegExp(LONG_SHELF) })
		.first()
		.click()
	await expect(page).toHaveURL(/\/library\/collections\//)
	const url = page.url()
	await page.goto(url)
	await expect(page.getByRole("link", { name: new RegExp(`^${OLDEST_TITLE}\\b`) })).toBeVisible()
})

test("create a collection, file a recipe, rename it, delete it, and Undo", async ({ page }) => {
	const name = `Soups ${suffix()}`
	await openLibrary(page, "?sheet=collection")
	await page.getByLabel("Name").fill(name)
	await page.getByRole("button", { name: "Create" }).click()
	await expect(page.getByText(`Created ${name}`)).toBeVisible()
	await page.getByRole("button", { name: /^Recipe actions, Miso salmon/ }).click()
	await page.getByRole("menuitem", { name: "Add to collection" }).click()
	await page.getByRole("button", { name: new RegExp(`^${name}`) }).click()
	await expect(page.getByText(`Added to ${name}`)).toBeVisible()
	await page.keyboard.press("Escape")
	await page
		.getByRole("link", { name: new RegExp(name) })
		.first()
		.click()
	await expect(page.getByRole("link", { name: /Miso salmon/ })).toBeVisible()
	await page.getByRole("button", { name: "Collection actions" }).click()
	await page.getByRole("menuitem", { name: "Rename" }).click()
	await page.getByLabel("Name").fill(`${name} renamed`)
	await page.getByRole("button", { name: "Rename" }).click()
	await expect(page.getByRole("heading", { name: `${name} renamed` })).toBeVisible()
	await page.getByRole("button", { name: "Collection actions" }).click()
	await page.getByRole("menuitem", { name: "Delete" }).click()
	await page.getByRole("button", { name: "Delete collection" }).click()
	await expect(page.getByText(`Deleted ${name} renamed`)).toBeVisible()
	await page.getByRole("button", { name: "Undo" }).click()
	await expect(
		page.getByRole("link", { name: new RegExp(`${name} renamed`) }).first(),
	).toBeVisible()
})

test("a search finds recipes from later pages", async ({ page }) => {
	await openLibrary(page, `?q=${encodeURIComponent(OLDEST_TITLE)}`)
	await expect(page.getByRole("link", { name: new RegExp(`^${OLDEST_TITLE}\\b`) })).toBeVisible()
})

test("an import is stopped, and a failed one is tried again", async ({ page }) => {
	await page.goto("/library")
	await page.evaluate(() =>
		(
			window as unknown as {
				__buna: { actions: { run(name: string, input: unknown): Promise<unknown> } }
			}
		).__buna.actions.run("import_recipe", { url: "http://127.0.0.1:9/nothing-here" }),
	)
	await page.goto("/library/imports")
	const failed = page.getByRole("button", { name: /127\.0\.0\.1/ }).first()
	await expect(failed).toBeVisible({ timeout: 30_000 })
	await expect(page.getByRole("heading", { name: "Needs you" })).toBeVisible({ timeout: 30_000 })
	await failed.click()
	await page.getByRole("button", { name: "Try again" }).click()
	await expect(page.getByRole("heading", { name: "Working" })).toBeVisible()
	await page
		.getByRole("button", { name: /127\.0\.0\.1/ })
		.first()
		.click()
	await page.getByRole("button", { name: "Stop this import" }).click()
	await expect(page.getByRole("button", { name: /127\.0\.0\.1/ })).toHaveCount(0)
})
