// The Library's review shots on the seeded lane (S5): the grid and list, a search, no matches, the
// filters, the import and new-collection sheets, a card's menu and the collection picker, a
// collection page, the Archived shelf, and the Imports page.
import type { Page } from "@playwright/test"
import { LONG_SHELF } from "../seed/library.ts"
import type { Shot } from "../shots.spec.ts"

const everything = (page: Page) => page.getByText(/^Everything · \d+\+?$/).waitFor()

export const shots: Shot[] = [
	{ name: "library-grid", path: "/library", setup: everything },
	{ name: "library-list", path: "/library?view=list", setup: everything },
	{ name: "library-search", path: "/library?q=soup", setup: everything },
	{
		name: "library-no-matches",
		path: "/library?q=zzzz",
		setup: (page) => page.getByText("No matches").waitFor(),
	},
	{
		name: "library-filters",
		path: "/library",
		setup: async (page) => {
			await everything(page)
			await page.getByRole("button", { name: "Filter" }).click()
			await page.getByRole("button", { name: "vegetarian" }).click()
		},
	},
	{
		name: "import-sheet",
		path: "/library?sheet=import",
		setup: (page) => page.getByText("Import recipe").waitFor(),
	},
	{
		name: "new-collection",
		path: "/library?sheet=collection",
		setup: (page) => page.getByLabel("Name").waitFor(),
	},
	{
		name: "recipe-menu",
		path: "/library",
		setup: async (page) => {
			await everything(page)
			await page.getByRole("button", { name: /^Recipe actions, Miso salmon/ }).click()
		},
	},
	{
		name: "picker",
		path: "/library",
		setup: async (page) => {
			await everything(page)
			await page.getByRole("button", { name: /^Recipe actions, Miso salmon/ }).click()
			await page.getByRole("menuitem", { name: "Add to collection" }).click()
		},
	},
	{
		name: "collection",
		path: "/library",
		setup: async (page) => {
			await everything(page)
			await page
				.getByRole("link", { name: /Weeknight favourites/ })
				.first()
				.click()
			await page.getByRole("button", { name: "Collection actions" }).waitFor()
		},
	},
	{
		name: "collection-long-shelf",
		path: "/library",
		setup: async (page) => {
			await everything(page)
			await page
				.getByRole("link", { name: new RegExp(LONG_SHELF) })
				.first()
				.click()
			await page.getByRole("button", { name: "Collection actions" }).waitFor()
		},
	},
	{
		name: "archived",
		path: "/library/collections/archived",
		setup: (page) => page.getByRole("heading", { name: "Archived" }).first().waitFor(),
	},
	{
		name: "imports",
		path: "/library/imports",
		setup: (page) => page.getByRole("heading", { name: "Imports" }).first().waitFor(),
	},
]
