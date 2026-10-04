// Shopping shots on the seeded lane ("Ana's Kitchen": a list grouped by aisle with one line checked,
// and a pantry of staples and usuals). `bun run shots -- shopping`. Selectors are by role and
// shape, not by seeded names, so the set survives the seed growing.
import type { Page } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"

const firstSectionDoor = (page: Page) =>
	page
		.getByRole("button", { name: / checked\. Section actions\.$/ })
		.first()
		.click()
const firstLine = (page: Page) => page.locator("button[data-line]").first()

export const shots: Shot[] = [
	{ name: "groceries-aisle", path: "/shopping" },
	{ name: "groceries-recipe", path: "/shopping?group=recipe" },
	{
		name: "checked-state",
		path: "/shopping",
		setup: async (page) => {
			await firstLine(page).click()
			await page.waitForTimeout(400)
		},
	},
	{ name: "section-drawer", path: "/shopping", setup: firstSectionDoor },
	{
		name: "remove-all-confirm",
		path: "/shopping",
		setup: async (page) => {
			await firstSectionDoor(page)
			await page.getByRole("button", { name: "Remove all items" }).click()
		},
	},
	{
		name: "group-by-drawer",
		path: "/shopping",
		setup: (page) => page.getByRole("button", { name: /^Group by/ }).click(),
	},
	{
		name: "units-drawer",
		path: "/shopping",
		setup: (page) => page.getByRole("button", { name: /^Units:/ }).click(),
	},
	{ name: "add-item", path: "/shopping?sheet=add-item" },
	{ name: "add-pantry", path: "/shopping?tab=pantry&sheet=add-pantry" },
	{
		name: "row-menu",
		path: "/shopping",
		setup: async (page) => {
			await firstLine(page).click({ button: "right" })
			await page.getByRole("menuitem", { name: "Remove" }).waitFor()
		},
	},
	{ name: "pantry-tab", path: "/shopping?tab=pantry" },
	{
		name: "pantry-menu",
		path: "/shopping?tab=pantry",
		setup: async (page) => {
			await page.getByRole("region", { name: "Staples" }).getByRole("button").first().click()
			await page.getByRole("menuitem", { name: "Remove" }).waitFor()
		},
	},
	{ name: "shared-list-missing", path: "/shopping/no-such-link" },
]
