import { readFileSync } from "node:fs"
import { expect, type Page, test } from "@playwright/test"
import { COOK_SPEC_DAY_OFFSET, cookFixtures } from "./seed/cook.ts"
import { type Session, signIn, utcDate } from "./support/backend.ts"

// S7 journeys on the seeded lane, signed in as the owner, reached by deep link only. Each test
// makes its own recipes and lunch with a unique suffix, so nothing here leans on another spec.
//   Library: next, a timer, finish, a note and one tap on Done: one cook log. Put down, a cook waits in
//   its pill.
//   Planned (?slot=&dish=): the first dish cooked and handed off, the second finished, Done saved:
//   both dishes cooked, the feedback on the second, and nothing logged on the side.

type Slot = { _id: string; mealType?: string; dishes?: Array<{ dishId: string; status?: string }> }

let session: Session
test.beforeAll(async () => {
	session = await signIn("seeded")
})

/** Cook writes a planned dish through Plan's actions; until S3 builds them they are unavailable. */
const planBuilt = !readFileSync("src/domains/plan/actions.ts", "utf8").includes(
	"available: () => false",
)

const suffix = () => ` ${crypto.randomUUID().slice(0, 6)}`
const day = utcDate(COOK_SPEC_DAY_OFFSET)

async function lunchOf(riceId: string) {
	const calendar = await session.query<{ slots: Slot[] }>("mealSlots:listUpcomingCalendar", {
		from: day,
		to: day,
	})
	const slot = calendar.slots.find((s) =>
		(s.dishes ?? []).some((d) => (d as { recipeId?: string }).recipeId === riceId),
	)
	if (!slot?.dishes?.[0] || !slot.dishes[1]) throw new Error("the spec's lunch did not land")
	return { slotId: slot._id, rice: slot.dishes[0].dishId, curry: slot.dishes[1].dishId }
}

/**
 * This spec's day holds one lunch, its own, removed before and after: an upsert never replaces an
 * accepted lunch, and a cooked one is uncooked before it can go.
 */
async function clearLunch() {
	const calendar = await session.query<{ slots: Slot[] }>("mealSlots:listUpcomingCalendar", {
		from: day,
		to: day,
	})
	for (const slot of calendar.slots.filter((s) => s.mealType === "lunch")) {
		for (const dish of slot.dishes ?? [])
			if (dish.status === "cooked")
				await session.mutation("mealSlots:setSlotStatus", {
					slotId: slot._id,
					dishId: dish.dishId,
					action: "uncook",
				})
		await session.mutation("mealSlots:deleteSlot", { slotId: slot._id })
	}
}

/** The recipe Cook and Done lead back to: a phone's page of it, on the desktop beside the Library, or
 *  beside the Plan when it is a meal's. */
function recipeAt(page: Page, recipe: string, slot?: string) {
	if ((page.viewportSize()?.width ?? 0) < 700)
		return new RegExp(`/recipes/${recipe}${slot ? "\\?slot=" : "$"}`)
	return new RegExp(slot ? `/plan\\?read=${slot}` : `/library\\?read=${recipe}$`)
}

/** Cook opens with its focus on the surface, so its keys work at once. */
async function openCook(page: Page, path: string, first: RegExp) {
	await page.goto(path)
	await expect(page.getByRole("listitem", { name: /Current step/ })).toContainText(first)
}

test("a Library cook: next, a timer, finish, and Done saves one cook with the feedback", async ({
	page,
}) => {
	const { pancakes } = await cookFixtures(session, { suffix: suffix() })
	await openCook(page, `/recipes/${pancakes.id}/cook`, /Mash the bananas/)
	await page.getByRole("button", { name: "Next step" }).click()
	await expect(page).toHaveURL(/step=2/)
	await page.keyboard.press("t")
	await expect(page.getByRole("button", { name: /Rest the batter timer, step 2/ })).toBeVisible()
	await page.keyboard.press("ArrowRight")
	await page.keyboard.press("ArrowRight")
	// Cook reads a press within half a second of Next as a double tap, never as the finish.
	await page.waitForTimeout(600)
	await page.getByRole("button", { name: "I cooked it" }).click()

	await expect(page).toHaveURL(new RegExp(`/recipes/${pancakes.id}/done$`))
	await page.getByRole("button", { name: "Add a note for next time" }).click()
	await page.getByRole("textbox", { name: "Note" }).fill("Crisp edges")
	await page.getByRole("button", { name: "Loved it" }).click()
	await expect(page).toHaveURL(recipeAt(page, pancakes.id))

	const logs = await session.query<{ events: Array<{ note?: string }> }>("cookLogs:listCookLogs", {
		recipeId: pancakes.id,
		limit: 5,
	})
	expect(logs.events.filter((e) => e.note === "Crisp edges")).toHaveLength(1)
})

test("a planned lunch of two dishes: rice hands off to the curry, Done saves on the curry", async ({
	page,
}) => {
	test.skip(!planBuilt, "Plan's actions arrive with S3")
	await clearLunch()
	const { rice, curry } = await cookFixtures(session, { suffix: suffix(), lunchOn: day })
	try {
		const lunch = await lunchOf(rice.id)
		await openCook(
			page,
			`/recipes/${rice.id}/cook?slot=${lunch.slotId}&dish=${lunch.rice}&step=3`,
			/Rest off the heat/,
		)
		await page.getByRole("button", { name: /done$/ }).click()
		await expect(page.getByRole("heading", { name: /, done$/ })).toBeVisible()
		await page.getByRole("button", { name: /^Start / }).click()

		await expect(page).toHaveURL(new RegExp(`/recipes/${curry.id}/cook\\?slot=${lunch.slotId}`))
		await openCook(page, page.url().replace(/$/, "&step=3"), /curry sauce/)
		await page.getByRole("button", { name: "We ate it" }).click()
		await expect(page).toHaveURL(new RegExp(`/recipes/${curry.id}/done\\?slot=`))
		await page.getByRole("button", { name: "Not again" }).click()
		await expect(page).toHaveURL(recipeAt(page, curry.id, lunch.slotId))

		const after = await lunchOf(rice.id)
		const calendar = await session.query<{ slots: Slot[] }>("mealSlots:listUpcomingCalendar", {
			from: day,
			to: day,
		})
		const slot = calendar.slots.find((s) => s._id === after.slotId)
		expect(slot?.dishes?.map((d) => d.status)).toEqual(["cooked", "cooked"])
		expect(slot?.dishes?.[1]).toMatchObject({ feedback: { sentiment: "down" } })
	} finally {
		await clearLunch()
	}
})

test("a recipe slug opens Cook at its step, then Done saves against the real recipe", async ({
	page,
}) => {
	const { pancakes } = await cookFixtures(session, { suffix: suffix() })
	await openCook(page, `/recipes/${pancakes.slug}/cook?step=4&servings=2`, /serve warm/)
	await page.getByRole("button", { name: "I cooked it" }).click()
	await expect(page).toHaveURL(new RegExp(`/recipes/${pancakes.slug}/done$`))
	await expect(page.getByRole("heading", { name: "Enjoy your meal" })).toBeVisible()
	await page.reload()
	await page.getByRole("button", { name: "Add a note for next time" }).click()
	const note = page.getByRole("textbox", { name: "Note" })
	await note.fill("Slug cook")
	await expect(note).toHaveValue("Slug cook")
	await page.getByRole("button", { name: "Save the note" }).click()
	await expect(page).toHaveURL(recipeAt(page, pancakes.slug))
	const logs = await session.query<{ events: Array<{ note?: string }> }>("cookLogs:listCookLogs", {
		recipeId: pancakes.id,
		limit: 5,
	})
	expect(logs.events.filter((event) => event.note === "Slug cook")).toHaveLength(1)
})

test("a cook put down waits in its pill on every page, with its timer, and is stopped there", async ({
	page,
}) => {
	const { pancakes } = await cookFixtures(session, { suffix: suffix() })
	await openCook(page, `/recipes/${pancakes.id}/cook?step=2`, /Rest|batter/)
	await page.keyboard.press("t")
	await page.getByRole("button", { name: "Put it down for a moment" }).click()
	await expect(page).toHaveURL(recipeAt(page, pancakes.id))
	const pill = page.getByRole("button", { name: /^Back to cooking .* Step 2 Rest the batter/ })
	await expect(pill).toBeVisible()
	await page.goto("/shopping")
	await pill.click()
	await expect(page.getByRole("listitem", { name: "Current step 2" })).toBeVisible()
	await expect(pill).toHaveCount(0)
	await page.keyboard.press("Escape")
	await expect(page).toHaveURL(/\/shopping$/)
	await page.getByRole("button", { name: "Stop cooking" }).click()
	await page.getByRole("alertdialog").getByRole("button", { name: "Stop cooking" }).click()
	await expect(pill).toHaveCount(0)
})

for (const state of ["missing", "archived"] as const) {
	test(`${state} recipe links show not found in Cook and Done by id and slug`, async ({ page }) => {
		const { pancakes } = await cookFixtures(session, { suffix: suffix() })
		await session.mutation("recipes:remove", { id: pancakes.id })
		if (state === "missing") await session.mutation("recipes:destroy", { id: pancakes.id })
		for (const address of [pancakes.id, pancakes.slug]) {
			for (const room of ["cook", "done"]) {
				await page.goto(`/recipes/${address}/${room}`)
				await expect(page.getByText("This recipe isn't here")).toBeVisible()
				await expect(page.locator("[aria-busy='true']")).toHaveCount(0)
				await expect(page.getByRole("button", { name: "Go back" })).toBeVisible()
			}
		}
	})
}
