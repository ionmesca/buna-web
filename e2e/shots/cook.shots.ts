// Cook and Done on the seeded lane (S7), from e2e/seed/cook.ts: a step with its chips and a timer
// to start, two timers running, a timer run out, the phone's Steps sheet, a cook put down, in
// its pill, the handoff between the seed lunch's two dishes, and Done. The ids are looked up as the owner at
// load time. The side sheet of a narrow card is in Cook's fake-household shots
// (src/domains/cook/ui/cook.shots.browser.test.tsx), which need no extra seed.

import type { Page } from "@playwright/test"
import { COOK_DAY_OFFSET } from "../seed/cook.ts"
import type { Shot } from "../shots.spec.ts"
import { signIn, utcDate } from "../support/backend.ts"

const session = await signIn("seeded")
const { recipes } = await session.query<{ recipes: Array<{ _id: string; title: string }> }>(
	"recipes:cards",
	{ limit: 100 },
)
const idOf = (title: string) => {
	const found = recipes.find((r) => r.title === title)
	if (!found) throw new Error(`cook shots: no seeded recipe "${title}"`)
	return found._id
}
const pancakes = idOf("Banana pancakes")
const rice = idOf("Steamed rice")
const day = utcDate(COOK_DAY_OFFSET)
const { slots } = await session.query<{
	slots: Array<{ _id: string; dishes?: Array<{ dishId: string; recipeId?: string }> }>
}>("mealSlots:listUpcomingCalendar", { from: day, to: day })
const lunch = slots.find((s) => s.dishes?.[0]?.recipeId === rice)
if (!lunch?.dishes?.[0]) throw new Error("cook shots: no seeded lunch of rice and curry")
const riceAtLunch = `/recipes/${rice}/cook?slot=${lunch._id}&dish=${lunch.dishes[0].dishId}`

/**
 * Each frame starts a fresh cook: the last frame's timers and finish are remembered in this
 * browser (only Cook's own keys go; the session stays signed in).
 */
async function fresh(page: Page) {
	await page.evaluate(() => {
		for (const store of [localStorage, sessionStorage])
			for (const key of Object.keys(store)) if (key.startsWith("buna.cook.")) store.removeItem(key)
	})
	await page.reload()
	await page.getByRole("listitem", { name: /Current step/ }).waitFor()
}

/** Starts a step timer and waits until it runs, so the next tap meets the settled dock. */
async function start(page: Page, label: string) {
	await page.getByRole("button", { name: new RegExp(`Start ${label} timer`) }).click()
	await page.getByRole("button", { name: new RegExp(`${label} timer, step`) }).waitFor()
}

export const shots: Shot[] = [
	{ name: "cook-step", path: `/recipes/${pancakes}/cook?step=2` },
	{
		name: "cook-timers-running",
		path: `/recipes/${pancakes}/cook?step=3`,
		setup: async (page) => {
			await fresh(page)
			await start(page, "First side")
			await start(page, "Second side")
		},
	},
	{
		name: "cook-timer-finished",
		path: `/recipes/${pancakes}/cook?step=3`,
		setup: async (page) => {
			await fresh(page)
			await start(page, "First side")
			// The cook is saved in this browser; its timer is moved back so it has run out.
			await page.evaluate((key) => {
				const saved = JSON.parse(localStorage.getItem(key) ?? "{}")
				for (const timer of saved.timers ?? []) timer.endsAt = Date.now() - 1_000
				localStorage.setItem(key, JSON.stringify(saved))
			}, `buna.cook.recipe.${pancakes}`)
			await page.reload()
			await page.getByRole("button", { name: /First side timer, step \d done/ }).waitFor()
		},
	},
	{
		name: "cook-phone-steps-sheet",
		path: `/recipes/${pancakes}/cook?step=2`,
		only: "phone",
		setup: async (page) => {
			await page.getByRole("button", { name: /steps and ingredients$/ }).click()
		},
	},
	{
		name: "cook-put-down",
		path: `/recipes/${pancakes}/cook?step=3`,
		setup: async (page) => {
			await fresh(page)
			await start(page, "First side")
			await page.getByRole("button", { name: "Put it down for a moment" }).click()
			await page
				.getByRole("button", { name: /^Back to cooking / })
				.first()
				.waitFor()
		},
	},
	{
		name: "cook-handoff",
		path: `${riceAtLunch}&step=3`,
		setup: async (page) => {
			await fresh(page)
			await page.getByRole("button", { name: "Steamed rice done" }).click()
			await page.getByRole("heading", { name: "Steamed rice, done" }).waitFor()
		},
	},
	{ name: "done", path: `/recipes/${pancakes}/done` },
]
