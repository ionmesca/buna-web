// The catalog's Save button lands here: the recipe is in the Library and opens, a second press opens
// the same one, and a save that can't happen leads to where the app shows why.
import "@/design-system/styles/app.css"
import { expect, test, vi } from "vitest"
import { render } from "vitest-browser-react"
import { createLibraryApp } from "../../../../fixtures/household/library-app"
import { SaveFromCatalog } from "./SaveFromCatalog"

async function press(slug: string, app = createLibraryApp()) {
	const go = vi.fn()
	const screen = await render(
		<app.Providers>
			<SaveFromCatalog slug={slug} wait={<p>Wait</p>} go={go} />
		</app.Providers>,
	)
	await expect.poll(() => go.mock.calls.length).toBeGreaterThan(0)
	const to = go.mock.lastCall?.[0] as string
	return { app, to, screen, calls: go.mock.calls.length }
}

test("saves the recipe into the Library and opens it; a second press opens the same one", async () => {
	const first = await press("banana-bread")
	const saved = first.app.fake.db.all("recipes").filter((row) => row.title === "Banana bread")
	expect(saved).toHaveLength(1)
	expect(first.to).toBe(`/recipes/${saved[0]?._id}`)
	await expect.element(first.screen.getByText("Saving to your library")).toBeVisible()
	await first.screen.unmount()

	const second = await press("banana-bread", first.app)
	expect(second.to).toBe(first.to)
	expect(second.app.fake.db.all("recipes")).toHaveLength(first.app.fake.db.all("recipes").length)
})

test("a save that fails leads to Imports, a refused one and a broken address to the Library", async () => {
	expect((await press("fail-this")).to).toBe("/library?sheet=import")
	const refused = await press("limit-reached")
	expect(refused.to).toBe("/library")
	await expect.element(refused.screen.getByText(/today's import limit/)).toBeVisible()
	const broken = await press("not a recipe")
	expect(broken.to).toBe("/library")
	expect(broken.app.fake.db.all("importJobs").some((row) => /not/.test(String(row.url)))).toBe(
		false,
	)
})
