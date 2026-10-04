/**
 * The Read page's review shots on the seeded lane (e2e/seed/recipe.ts): `bun run shots -- recipe`.
 * The fuller set (pane, plan meal, nutrition, archived, failed, loading) renders from fixtures in
 * the S6 browser harness, since the seeded backend has no nutrition estimate, no plan meal and no
 * archived slug to open.
 */
import type { Page } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"

const STEW = "/recipes/lemony-chickpea-stew"
const tap = (name: string | RegExp) => async (page: Page) => {
	await page.getByRole("heading", { level: 1 }).waitFor()
	await page.getByRole("button", { name }).click()
}

export const shots: Shot[] = [
	{ name: "page", path: STEW },
	{
		name: "page-lower",
		path: STEW,
		setup: async (page) => {
			await page.getByRole("heading", { level: 1 }).waitFor()
			await page.getByRole("heading", { name: "Steps" }).scrollIntoViewIfNeeded()
		},
	},
	{ name: "no-photo-plate", path: "/recipes/tomato-soup-with-toast" },
	{ name: "menu-library", path: STEW, setup: tap("Recipe actions") },
	{ name: "units", path: STEW, setup: tap(/^Units, /) },
	{ name: "not-found", path: "/recipes/no-such-recipe-anywhere" },
]
