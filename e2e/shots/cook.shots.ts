// Cook and Done on the seeded lane (S7), from e2e/seed/cook.ts: a step with its chips and a timer
// to start, two timers running, the phone's Steps sheet, the handoff between the seed lunch's two
// dishes, and Done for the pancakes' 12th cook. The ids are looked up as the owner at load time.

import type { Page } from "@playwright/test"
import { COOK_DAY_OFFSET } from "../seed/cook.ts"
import type { Shot } from "../shots.spec.ts"
import { signIn, utcDate } from "../support/backend.ts"

const session = await signIn("seeded")
const { recipes } = await session.query<{ recipes: Array<{ _id: string; title: string }> }>(
	"recipes:list",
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

export const shots: Shot[] = [
	{ name: "cook-step", path: `/recipes/${pancakes}/cook?step=2` },
	{
		name: "cook-timers-running",
		path: `/recipes/${pancakes}/cook?step=3`,
		setup: async (page) => {
			await fresh(page)
			await page.getByRole("button", { name: /Start First side timer/ }).click()
			await page.getByRole("button", { name: /Start Second side timer/ }).click()
		},
	},
	{
		name: "cook-phone-steps-sheet",
		path: `/recipes/${pancakes}/cook?step=2`,
		only: "phone",
		setup: async (page) => {
			await page.getByRole("button", { name: "Steps and ingredients" }).click()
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
	{ name: "done-12th-cook", path: `/recipes/${pancakes}/done` },
]
