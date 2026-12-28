// Shopping shots on the seeded lane ("Ana's Kitchen": a list grouped by aisle with one line checked,
// and a pantry of staples and usuals). `bun run shots shopping` (no "--"). Selectors are by role and
// shape, not by seeded names, so the set survives the seed growing.
import { type Page, test } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"

const firstSectionDoor = (page: Page) =>
	page
		.getByRole("button", { name: / checked\. Section actions\.$/ })
		.first()
		.click()
/** A row of the open menu: a menu item on the desktop, a drawer button on the phone. */
const menuRow = (page: Page, name: string) =>
	page
		.getByRole("menuitem", { name })
		.or(page.getByRole("dialog").getByRole("button", { name, exact: true }))
const firstLine = (page: Page) => page.locator("button[data-line]").first()

// The runner shoots a whole domain inside one test, under Playwright's default 30 s. Thirteen
// shots in four frames need about ninety seconds, so the first setup gives this test room (the
// runner-level fix is logged in docs/decisions/2026-10-04-s4-shots-timeout.md).
const room = async () => test.setTimeout(240_000)

export const shots: Shot[] = [
	{ name: "groceries-aisle", path: "/shopping", setup: room },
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
			await menuRow(page, "Remove all items").click()
		},
	},
	{
		name: "shopping-options",
		path: "/shopping",
		only: "phone",
		setup: (page) => page.getByRole("button", { name: "Shopping", exact: true }).click(),
	},
	{
		name: "group-by-menu",
		path: "/shopping",
		only: "desktop",
		setup: (page) => page.getByRole("button", { name: /^Group by/ }).click(),
	},
	{
		name: "units-menu",
		path: "/shopping",
		only: "desktop",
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
			await menuRow(page, "Remove").waitFor()
		},
	},
	{ name: "shared-list-missing", path: "/shopping/no-such-link" },
]
