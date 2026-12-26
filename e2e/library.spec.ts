// The Library on the seeded lane (S5), reached only by deep links: a told recipe saved to the
// Library under its own title; a collection whose member is on the Library's last page; a
// collection's whole life with Undo; a search that finds recipes past page one; an import stopped
// while it pulls; Back from an edited review (held at review), on the Library and on Imports, asks
// first. Every name a spec makes carries a unique suffix.
import { expect, type Page, test } from "@playwright/test"
import { LONG_SHELF, OLDEST_TITLE } from "./seed/library.ts"
import { signIn } from "./support/backend.ts"
import { holdImportsAtReview } from "./support/held-review.ts"

const suffix = () => Date.now().toString(36)

/** A row of the open menu: anchored on the desktop, a drawer on the phone. */
const menuRow = (page: Page, name: string) =>
	page
		.getByRole("menuitem", { name, exact: true })
		.or(page.getByRole("dialog").getByRole("button", { name, exact: true }))

async function openLibrary(page: Page, search = "") {
	await page.goto(`/library${search}`)
	await expect(page.getByText(/^Everything · \d+\+?$/)).toBeVisible()
}

test("a told recipe saves itself under its own title and lands in the Library", async ({
	page,
}) => {
	// Every finished import ends as a saved recipe (backend, 11 Nov 2026), so there is no review
	// step to pass through: the told name is the title it lands under.
	const title = `Buttered toast ${suffix()}`
	await openLibrary(page, "?sheet=import")
	await page.getByLabel("Link", { exact: true }).fill("not a link")
	await page.getByRole("button", { name: "Import", exact: true }).click()
	await expect(page.getByText("That doesn't look like a link. Paste a recipe URL.")).toBeVisible()
	await page.getByRole("button", { name: "No link? Tell it to me" }).click()
	await page
		.getByLabel("Recipe", { exact: true })
		.fill(
			`Recipe name: ${title}. Serves two. Ingredients: 2 slices bread; 1 tbsp butter. Toast the bread. Butter it.`,
		)
	await page.getByRole("button", { name: "Import", exact: true }).click()
	await page.getByRole("searchbox").fill(title)
	await expect(page.getByRole("link", { name: new RegExp(title) })).toBeVisible({ timeout: 30_000 })
})

/**
 * A told recipe, imported and held at review (its card is on the Library). It saves itself on the
 * backend like any import; the page is shown it still waiting, so the review editor can open.
 */
async function tellARecipe(page: Page) {
	await holdImportsAtReview(page)
	await openLibrary(page, "?sheet=import")
	await page.getByRole("button", { name: "No link? Tell it to me" }).click()
	await page
		.getByLabel("Recipe", { exact: true })
		.fill(
			`Recipe name: Toast ${suffix()}. Ingredients: 2 slices bread; 1 tbsp butter. Toast the bread. Butter it.`,
		)
	await page.getByRole("button", { name: "Import", exact: true }).click()
	await expect(page.getByRole("button", { name: /^Review\./ }).first()).toBeVisible({
		timeout: 30_000,
	})
}

const back = (page: Page) => page.evaluate(() => history.back())

test("Back from an edited review asks first, pressed twice too; Cancel stays, Discard goes", async ({
	page,
}) => {
	const edited = `Edited toast ${suffix()}`
	await tellARecipe(page)
	await page
		.getByRole("button", { name: /^Review\./ })
		.first()
		.click()
	const title = page.getByLabel("Title")
	await title.fill(edited)
	const ask = page.getByRole("alertdialog", { name: "Discard changes?" })
	await back(page)
	await expect(ask).toBeVisible()
	// A second Back while the question is up stays put too, and leaves history whole.
	await back(page)
	await expect(page).toHaveURL(/review=/)
	await ask.getByRole("button", { name: "Cancel" }).click()
	await expect(title).toHaveValue(edited)
	await expect(page).toHaveURL(/review=/)
	await back(page)
	await expect(ask).toBeVisible()
	await ask.getByRole("button", { name: "Discard changes" }).click()
	await expect(page.getByRole("heading", { name: "Review recipe" })).toHaveCount(0)
	await expect(page).not.toHaveURL(/review=/)
	await expect(page).toHaveURL(/\/library$/)
})

test("a jump of several entries or a link away asks too, and Discard keeps history whole", async ({
	page,
}) => {
	// History: ?sheet=import, then /library (the sheet closed), then the review.
	await tellARecipe(page)
	const card = page.getByRole("button", { name: /^Review\./ }).first()
	const title = page.getByLabel("Title")
	const ask = page.getByRole("alertdialog", { name: "Discard changes?" })
	await card.click()
	await title.fill(`Jumped ${suffix()}`)
	await page.evaluate(() => history.go(-2))
	await expect(ask).toBeVisible()
	await expect(page).toHaveURL(/review=/)
	await ask.getByRole("button", { name: "Discard changes" }).click()
	await expect(page).toHaveURL(/\/library\?sheet=import$/)
	// The entries in between are still there: Forward lands on the plain Library.
	await page.evaluate(() => history.forward())
	await expect(page).toHaveURL(/\/library$/)

	await card.click()
	await title.fill(`Left ${suffix()}`)
	await page.evaluate(() =>
		(
			window as unknown as {
				__buna: { actions: { run(name: string, input: unknown): Promise<unknown> } }
			}
		).__buna.actions.run("go_plan", {}),
	)
	await expect(ask).toBeVisible()
	await expect(page).toHaveURL(/review=/)
	await ask.getByRole("button", { name: "Discard changes" }).click()
	await expect(page).toHaveURL(/\/plan/)
	await back(page)
	await expect(page).toHaveURL(/\/library\?review=/)
})

test("Back from an edited review opened on Imports asks first too", async ({ page }) => {
	await tellARecipe(page)
	await page.goto("/library/imports")
	await page
		.getByRole("button", { name: /Review$/ })
		.first()
		.click()
	const title = page.getByLabel("Title")
	await title.fill(`Edited on Imports ${suffix()}`)
	const ask = page.getByRole("alertdialog", { name: "Discard changes?" })
	await back(page)
	await expect(ask).toBeVisible()
	await expect(page).toHaveURL(/\/library\/imports\?review=/)
	await ask.getByRole("button", { name: "Discard changes" }).click()
	await expect(page.getByRole("heading", { name: "Review recipe" })).toHaveCount(0)
	await expect(page).toHaveURL(/\/library\/imports$/)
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
	await page.getByLabel("Name", { exact: true }).fill(name)
	await page.getByRole("button", { name: "Create" }).click()
	await expect(page.getByText(`Created ${name}`)).toBeVisible()
	await page.getByRole("button", { name: /^Recipe actions, Miso salmon/ }).click()
	await menuRow(page, "Add to collection").click()
	await page.getByRole("button", { name: new RegExp(`^${name}`) }).click()
	await expect(page.getByText(`Added to ${name}`)).toBeVisible()
	await page.keyboard.press("Escape")
	await page
		.getByRole("link", { name: new RegExp(name) })
		.first()
		.click()
	await expect(page.getByRole("link", { name: /Miso salmon/ })).toBeVisible()
	await page.getByRole("button", { name: "Collection actions" }).click()
	await menuRow(page, "Rename").click()
	await page.getByLabel("Name", { exact: true }).fill(`${name} renamed`)
	await page.getByRole("button", { name: "Rename" }).click()
	await expect(page.getByRole("heading", { name: `${name} renamed` })).toBeVisible()
	await page.getByRole("button", { name: "Collection actions" }).click()
	await menuRow(page, "Delete").click()
	await page.getByRole("button", { name: "Delete collection" }).click()
	await expect(page.getByText(`Deleted ${name} renamed`)).toBeVisible()
	await page
		.getByRole("listitem", { name: `Deleted ${name} renamed` })
		.getByRole("button", { name: "Undo" })
		.click()
	await expect(
		page.getByRole("link", { name: new RegExp(`${name} renamed`) }).first(),
	).toBeVisible()
})

test("a search finds recipes from later pages", async ({ page }) => {
	await openLibrary(page, `?q=${encodeURIComponent(OLDEST_TITLE)}`)
	await expect(page.getByRole("link", { name: new RegExp(`^${OLDEST_TITLE}\\b`) })).toBeVisible()
})

test("an import in flight is stopped and rests under Done until it is removed", async ({
	page,
}) => {
	// Signed in and loaded first, so the import runs as the household. A closed loopback port keeps
	// the job pulling (the lane has no recipe page to fetch; Try again on a failed row is covered on
	// the fake backend in CollectionScreen.browser.test.tsx).
	const path = `nothing-here-${suffix()}`
	await openLibrary(page)
	await page.evaluate(
		(url) =>
			(
				window as unknown as {
					__buna: { actions: { run(name: string, input: unknown): Promise<unknown> } }
				}
			).__buna.actions.run("import_recipe", { url }),
		`http://127.0.0.1:9/${path}`,
	)
	await page.goto("/library/imports")
	// The row itself, not the ⋯ beside it, which is named for the import too.
	const rowName = new RegExp(`^(?!Import actions).*${path}`)
	const row = page.getByRole("button", { name: rowName })
	await expect(row).toBeVisible({ timeout: 15_000 })
	await row.click()
	await menuRow(page, "Stop import").click()
	const done = page.getByRole("region", { name: "Done" }).getByRole("button", { name: rowName })
	await expect(done).toBeVisible()
	await expect(done).toContainText("You stopped this import")
	await done.click()
	await menuRow(page, "Remove from Imports").click()
	await expect(row).toHaveCount(0)
	// The row goes at once; a reload before the backend has heard would take the removal with it.
	const session = await signIn("seeded")
	await expect
		.poll(async () => JSON.stringify(await session.query("importJobs:getVisibleJobs", {})))
		.not.toContain(path)
	await page.reload()
	await expect(page.getByRole("heading", { name: "Imports" })).toBeVisible()
	await expect(row).toHaveCount(0)
})
