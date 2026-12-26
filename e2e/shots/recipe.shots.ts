/**
 * The Read page's review shots on the seeded lane (e2e/seed/recipe.ts): `bun run shots recipe`.
 * The pane beside Plan's list and a plan meal's menu read the Plan's seed (e2e/seed/plan.ts). The
 * fuller set (nutrition, archived, failed, loading) renders from fixtures in the S6 browser harness,
 * since the seeded backend has no nutrition estimate and no archived slug to open.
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
			// The page's lower half: the household's memory centred, the foot below it, and on the phone rows under
			// the top dissolve. scrollIntoViewIfNeeded would not move at 1440, where it peeks in.
			await page
				.getByRole("heading", { name: /^Cooked / })
				.evaluate((heading) => heading.scrollIntoView({ block: "center" }))
		},
	},
	{ name: "no-photo-plate", path: "/recipes/tomato-soup-with-toast" },
	{ name: "menu-library", path: STEW, setup: tap("Recipe actions") },
	{ name: "units", path: STEW, setup: tap(/^Units, /) },
	{ name: "not-found", path: "/recipes/no-such-recipe-anywhere" },
	// Tonight's dinner read beside Plan's list (the pane, desktop only), and its page on the phone.
	{
		name: "pane-plan",
		path: "/plan",
		only: "desktop",
		setup: async (page) => {
			await page.getByRole("link", { name: /^Lentil and squash soup, / }).click()
			await page.getByRole("heading", { level: 1, name: "Lentil and squash soup" }).waitFor()
		},
	},
	{
		name: "plan-meal-menu",
		path: "/plan",
		setup: async (page) => {
			await page.getByRole("link", { name: /^Lentil and squash soup, / }).click()
			await page.getByRole("heading", { level: 1, name: "Lentil and squash soup" }).waitFor()
			await page.getByRole("button", { name: "Recipe actions" }).click()
		},
	},
]
