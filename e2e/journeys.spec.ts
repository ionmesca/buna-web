import { rmSync } from "node:fs"
import { expect, type Locator, type Page, test } from "@playwright/test"
import globalSetup, { OWNER_STATE } from "./global-setup.ts"
import { cookFixtures } from "./seed/cook.ts"
import { type Session, signIn } from "./support/backend.ts"
import { cleanupPlanningTurn, reportPlanningCleanupFailure } from "./support/planning-turn.ts"

// INT journeys on the seeded lane: the paths a person takes ACROSS rooms, each package's screens
// reached through the others (Library → Read → Cook → Done → Plan; a Library card → Plan; a chat
// receipt → its meal; the + sheet and Chat sharing a draft; the palette and C; one units lens).
// Signed in as the owner (Ana), on the local backend with the fake model. The lane is shared by
// both projects and every spec, so each journey makes what it changes under a unique suffix and
// puts back what it took (an Undo, or a finally that clears its own meal).

const DAY = 86_400_000
/** The Plan's own calendar day (local, as the app reads it), `offset` days from today. */
const day = (offset: number) => new Date(Date.now() + offset * DAY).toLocaleDateString("en-CA")
const weekday = (offset: number) =>
	new Date(Date.now() + offset * DAY).toLocaleDateString("en-GB", { weekday: "long" })
const suffix = () => ` ${crypto.randomUUID().slice(0, 6)}`
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

let session: Session
test.beforeAll(async () => {
	session = await signIn("seeded")
})

let planningTurn: { message: string; date: string; submitted: boolean } | undefined

test.afterEach(async ({ page }, info) => {
	const turn = planningTurn
	planningTurn = undefined
	if (!turn?.submitted) return
	try {
		await cleanupPlanningTurn(session, {
			...turn,
			invalidate: () => rmSync(OWNER_STATE, { force: true }),
			recover: async () => {
				// Stop late writes by rebuilding the locked LOCAL lane, not just its meal row.
				// Missing owner state blocks later contexts if recovery cannot finish.
				info.setTimeout(12 * 60_000)
				rmSync(OWNER_STATE, { force: true })
				await page
					.context()
					.close()
					.catch(() => {})
				const previous = {
					E2E_RESET: process.env.E2E_RESET,
					E2E_SIGNED_OUT: process.env.E2E_SIGNED_OUT,
				}
				process.env.E2E_RESET = "1"
				process.env.E2E_SIGNED_OUT = "0"
				try {
					await globalSetup(info.config)
					session = await signIn("seeded")
					return session
				} finally {
					for (const [key, value] of Object.entries(previous)) {
						if (value === undefined) delete process.env[key]
						else process.env[key] = value
					}
				}
			},
		})
	} catch (error) {
		await reportPlanningCleanupFailure(error, info)
	}
})

const phone = (page: Page) => (page.viewportSize()?.width ?? 0) < 700

/** The shared toast is a Base UI toast: a non-modal dialog named by its message. */
const toast = (page: Page, message: string | RegExp) =>
	page.locator("[data-slot=toast-viewport]").getByRole("dialog").filter({ hasText: message })

/** A Plan row's body, named "Title, [day,] Meal, [dish n of m,] Status". */
const planRow = (page: Page, title: string) =>
	page.locator("[data-meal]").filter({ hasText: title }).first().locator("a, button").first()

/**
 * Goes to a room the way a person does: the sidebar on the desktop; on a phone the tab capsule,
 * after the page's Back when a deep page has put the tabs away. A room's link may carry a count
 * ("Shopping 13").
 */
async function goRoom(page: Page, room: "Plan" | "Shopping" | "Library") {
	const nav = phone(page)
		? page.getByRole("navigation", { name: "Rooms" })
		: page.getByRole("complementary", { name: "Navigation" })
	if (phone(page)) {
		const back = page.getByRole("link", { name: /^Back to / })
		await expect.poll(async () => (await nav.isVisible()) || (await back.isVisible())).toBe(true)
		if (!(await nav.isVisible())) await back.click()
	}
	await nav.getByRole("link", { name: new RegExp(`^${room}( \\d+)?$`) }).click()
	await expect(page).toHaveURL(new RegExp(`/${room.toLowerCase()}(\\?|$)`))
}

/** A deep page's way back to its room: the phone's Back circle, the desktop header's crumb. */
const backTo = (page: Page, room: string) =>
	phone(page)
		? page.getByRole("link", { name: `Back to ${room}`, exact: true })
		: page.getByRole("main").getByRole("link", { name: room, exact: true }).first()

/** The Library, searched for `title` with its own search field. */
async function findInLibrary(page: Page, title: string) {
	await goRoom(page, "Library")
	await expect(page.getByText(/^Everything · \d+\+?$/)).toBeVisible()
	await page.getByRole("searchbox").fill(title)
	const card = page.getByRole("link", { name: new RegExp(title) }).first()
	await expect(card).toBeVisible()
	return card
}

/** A row of the one recipe menu: anchored on the desktop, a drawer on the phone. */
const menuRow = (page: Page, name: string) =>
	page
		.getByRole("menuitem", { name, exact: true })
		.or(
			page
				.getByRole("dialog", { name: "Recipe actions" })
				.getByRole("button", { name, exact: true }),
		)

/** From the Read page's Start cooking to the finish pill, one Next at a time. */
async function cookThrough(page: Page, steps: number, finish: string) {
	await page.getByRole("button", { name: "Start cooking" }).click()
	await expect(page).toHaveURL(/\/recipes\/[^/]+\/cook/)
	await expect(page.getByRole("listitem", { name: /Current step/ })).toBeVisible()
	for (let step = 1; step < steps; step++) {
		await page.getByRole("button", { name: "Next step" }).click()
		await expect(page).toHaveURL(new RegExp(`step=${step + 1}`))
	}
	await page.getByRole("button", { name: finish }).click()
	await expect(page).toHaveURL(/\/recipes\/[^/]+\/done/)
}

type Slot = {
	_id: string
	mealType?: string
	dishes?: Array<{ dishId: string; status?: string }>
}

/**
 * Today's lunch is journey 1's (no seed or other spec plans one): removed before and after, since an
 * upsert never replaces an accepted lunch, and a cooked one is uncooked before it can go.
 */
async function clearLunch(date: string) {
	const calendar = await session.query<{ slots: Slot[] }>("mealSlots:listUpcomingCalendar", {
		from: date,
		to: date,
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

test("1. Library → Read → Cook → Done counts the cook; as today's lunch, Plan → Cook → Done marks the meal cooked", async ({
	page,
}) => {
	test.setTimeout(120_000)
	// A recipe of four steps, fresh, and planned as today's lunch ahead of time (written before the
	// journey, as a plan made last week would be).
	const tag = suffix()
	const name = `Banana pancakes${tag}`
	const { pancakes } = await cookFixtures(session, { suffix: tag })
	const today = day(0)
	await clearLunch(today)
	const planned = await session.mutation<{ success: boolean }>("mealSlots:upsertCalendarSlots", {
		slots: [
			{
				date: today,
				mealType: "lunch",
				status: "accepted",
				dishes: [{ recipeId: pancakes.id }],
			},
		],
	})
	expect(planned.success).toBe(true)
	try {
		await page.goto("/plan")
		await expect(planRow(page, name)).toHaveAccessibleName(`${name}, Lunch, Planned`)

		// From the Library: the Read page, Cook, and Done count the first cook of it.
		await (await findInLibrary(page, name)).click()
		await expect(page.getByRole("heading", { level: 1, name })).toBeVisible()
		await cookThrough(page, 4, "I cooked it")
		await expect(page.getByText("your 1st time")).toBeVisible()
		await page.getByRole("button", { name: "Liked it" }).click()
		await page.getByRole("button", { name: "Save" }).click()
		await expect(page).toHaveURL(new RegExp(`/recipes/${pancakes.id}$`))
		await expect(page.getByText(/^Made 1 time · last cooked today/)).toBeVisible()
		await backTo(page, "Library").click()
		await expect(page).toHaveURL(/\/library(\?|$)/)

		// A Library cook is not the plan's meal: today's lunch still waits. Cooked from the Plan, it is.
		await goRoom(page, "Plan")
		await expect(planRow(page, name)).toHaveAccessibleName(`${name}, Lunch, Planned`)
		await planRow(page, name).click()
		await expect(page.getByRole("heading", { level: 1, name })).toBeVisible()
		await cookThrough(page, 4, "I cooked it")
		await expect(page).toHaveURL(/\/done\?slot=/)
		await expect(page.getByText("your 2nd time")).toBeVisible()
		// No thumb or note this time: Done, not Save.
		await page.getByRole("button", { name: "Done", exact: true }).click()
		await expect(page).toHaveURL(new RegExp(`/recipes/${pancakes.id}\\?slot=`))
		await expect(page.getByText(/^Made 2 times · last cooked today/)).toBeVisible()
		await backTo(page, "Plan").click()
		await expect(page).toHaveURL(/\/plan$/)
		await expect(planRow(page, name)).toHaveAccessibleName(`${name}, Lunch, Cooked`)
	} finally {
		await clearLunch(today)
	}
})

test("2. a Library card's Add to plan lands on the chosen day and meal, with the toast and a working Undo", async ({
	page,
}) => {
	const name = `Journey dal${suffix()}`
	await session.mutation("recipes:create", {
		title: name,
		servings: 3,
		times: { total: 30 },
		ingredients: [{ raw: "200 g red lentils" }],
		steps: [{ text: "Simmer the lentils." }],
		actor: "e2e-journeys",
	})
	await page.goto("/plan")
	await findInLibrary(page, name)
	await page.getByRole("button", { name: `Recipe actions, ${name}` }).click()
	await menuRow(page, "Add to plan").click()

	await expect(page).toHaveURL(/\/plan\?sheet=add-meal&recipe=/)
	const sheet = page.getByTestId("add-meal-sheet")
	await expect(sheet.getByText(name)).toBeVisible()
	await sheet.getByRole("button", { name: /^Day: / }).click()
	await sheet.getByRole("button", { name: weekday(6), exact: true }).click()
	await sheet.getByRole("button", { name: /^Meal type: / }).click()
	await sheet.getByRole("button", { name: "Lunch", exact: true }).click()
	await expect(sheet.getByRole("button", { name: `Day: ${weekday(6)}` })).toBeVisible()
	await sheet.getByRole("button", { name: "Add to plan" }).click()

	const added = toast(page, `Added to ${weekday(6)} · Lunch`)
	await expect(added).toBeVisible()
	await expect(sheet).toHaveCount(0)
	await expect(planRow(page, name)).toHaveAccessibleName(`${name}, ${weekday(6)}, Lunch, Planned`)
	await added.getByRole("button", { name: "Undo" }).click()
	await expect(page.locator("[data-meal]").filter({ hasText: name })).toHaveCount(0)
})

/**
 * Sends `message` from a composer, once the thread has drawn (as a person sees it before typing),
 * and returns the rows that came after it. A send before that, on a fresh load, is bug 4 (3b).
 */
async function ask(scope: Locator, message: string): Promise<Locator> {
	const field = scope.getByRole("textbox", { name: "Ask Buna" })
	await expect(
		scope.getByRole("list", { name: "Conversation" }).locator("li").first(),
	).toBeVisible()
	await field.fill(message)
	await field.press("Enter")
	await expect(field).toHaveValue("")
	const mine = scope.getByRole("list", { name: "Conversation" }).locator("li", { hasText: message })
	await expect(mine).toBeVisible()
	return mine.locator("xpath=following-sibling::li")
}

test("3. a chat receipt opens its meal only when tapped, and the Plan leads with its strip", async ({
	page,
}) => {
	test.setTimeout(60_000)
	const message = `Plan dinner for tomorrow (${suffix().trim()})`
	const turn = { message, date: day(1), submitted: false }
	planningTurn = turn
	page.on("request", (request) => {
		if (request.url().endsWith("/agent/chat/stream") && request.postDataJSON()?.message === message)
			turn.submitted = true
	})
	await page.goto("/plan")
	await page.getByRole("button", { name: "Ask Buna", exact: true }).click()
	const frame = page.getByRole(phone(page) ? "dialog" : "complementary", { name: "Ask Buna" })
	const after = await ask(frame, message)
	const receipt = after
		.getByRole("button", { name: /dinner/i })
		.filter({ hasNotText: /^Undo/ })
		.first()
	// Admission and the fake model can take longer than the default five seconds.
	await expect(receipt).toBeVisible({ timeout: 15_000 })
	// The change is made, and nothing walks anywhere by itself (owner ruling): the Plan and its Ask
	// stay as they were until the tap.
	await page.waitForTimeout(1000)
	await expect(page).toHaveURL(/\/plan\?ask=1$/)
	await expect(frame).toBeVisible()
	await expect(page.getByTestId("resolve-sheet")).toHaveCount(0)
	await expect(page.getByLabel(/^Change: /)).toHaveCount(0)

	await receipt.click()
	await expect(page).toHaveURL(/\/plan\?meal=/)
	// The tap opens that meal (its sheet, titled by the dish) with the receipt's strip on the Plan.
	const sheet = page.getByTestId("resolve-sheet")
	await expect(sheet).toBeVisible()
	const dish = (await sheet.getByRole("heading").first().textContent())?.trim() ?? ""
	expect(dish).not.toBe("")
	const strip = page.getByLabel(/^Change: /)
	await expect(strip).toBeAttached()
	// The sheet is modal; once it closes, the Plan underneath reads the strip for that same meal.
	await page.keyboard.press("Escape")
	await expect(page).toHaveURL(/\/plan$/)
	await expect(strip).toHaveAccessibleName(new RegExp(`dinner · ${literal(dish)}$`))
	const rows = page.locator("[data-meal]").filter({ hasText: dish })
	const planned = await rows.count()
	expect(planned).toBeGreaterThan(0)
	// The strip's Undo takes the meal back off the plan (and leaves the shared lane as it was).
	await strip.getByRole("button", { name: "Undo" }).click()
	await expect(strip).toHaveCount(0)
	await expect(rows).toHaveCount(planned - 1)
	await expect(planRow(page, "Miso glazed salmon")).toHaveAccessibleName(
		/Tomorrow, Dinner, Suggested$/,
	)
})

test("3b. a message sent the moment Ask opens on a fresh load still reaches Buna", async ({
	page,
}) => {
	// A send made while Chat is still learning its household goes out once it knows (S8 r2/r3;
	// first-send.browser.test.tsx holds the race open deterministically).
	await page.goto("/plan?ask=1")
	const frame = page.getByRole(phone(page) ? "dialog" : "complementary", { name: "Ask Buna" })
	const message = `Add lemons to the shopping list (${suffix().trim()})`
	await frame.getByRole("textbox", { name: "Ask Buna" }).fill(message)
	await frame.getByRole("textbox", { name: "Ask Buna" }).press("Enter")
	const mine = frame.getByRole("list", { name: "Conversation" }).locator("li", { hasText: message })
	const undo = mine.locator("xpath=following-sibling::li").getByRole("button", { name: /^Undo/ })
	await expect(undo).toBeVisible()
	await undo.click()
})

/**
 * Native's PlusMenu doors per page, main first (docs/design-system/components/plus-menu.md in
 * buna-native), less the doors the web ruled out: Shopping's Check receipt (the Chat photo door,
 * hidden until the attachments fix: 2026-10-04-s4-grouping-and-tiles), the Library's From a photo
 * (no photo doors on the web: s5-library-ui 9) and Many links (one import sheet takes one link or
 * many: s5-library-core 7).
 */
const NATIVE_DOORS = {
	Plan: ["Add a meal", "Plan ahead", "Import"],
	Shopping: ["Add item", "Add to pantry", "From a recipe"],
	Library: ["From a link", "Collection"],
} as const

/** Opens the + sheet named `room` and reads its doors' short labels, in order. */
async function plusDoors(page: Page, room: keyof typeof NATIVE_DOORS) {
	await page.getByRole("button", { name: "Add or ask" }).first().click()
	const sheet = page.getByRole("dialog", { name: room })
	await expect(sheet).toBeVisible()
	const panel = sheet.getByRole("group", { name: room })
	// The row draws each door's short label under its tile; the list draws the whole verb, so the
	// short labels are read from the panel's own copy of them (what the row would draw).
	const labels = await panel.locator("[data-plus-measure]").allTextContents()
	return { sheet, labels }
}

async function closePlus(page: Page, sheet: Locator) {
	if (phone(page)) await sheet.getByRole("button", { name: "Close" }).click()
	else await page.keyboard.press("Escape")
	await expect(sheet).toHaveCount(0)
}

test("4a. the + sheet on Shopping and the Library offers native's doors", async ({ page }) => {
	await page.goto("/plan")
	for (const room of ["Shopping", "Library"] as const) {
		await goRoom(page, room)
		const { sheet, labels } = await plusDoors(page, room)
		expect(labels).toEqual(NATIVE_DOORS[room])
		await expect(sheet.getByRole("group", { name: room }).getByRole("button")).toHaveCount(
			labels.length,
		)
		await closePlus(page, sheet)
	}
})

test.fixme("4b. the + sheet on the Plan offers native's doors: Add a meal, Plan ahead, Import", async ({
	page,
}) => {
	// FIXME(INT): the web Plan's + has only "Add a meal"; native's Plan ahead and Import tiles are
	// missing (journeys report, bug 1).
	await page.goto("/plan")
	const { labels } = await plusDoors(page, "Plan")
	expect(labels).toEqual(NATIVE_DOORS.Plan)
})

test("4c. the + sheet's Ask field and Chat share one draft", async ({ page }) => {
	const first = `Something warm for Sunday (${suffix().trim()})`
	const second = `${first}, without mushrooms`
	await page.goto("/plan")
	const { sheet } = await plusDoors(page, "Plan")
	await sheet.getByRole("textbox", { name: "Ask Buna" }).fill(first)
	await closePlus(page, sheet)

	// Typed in the +, it is in Ask.
	await page.getByRole("button", { name: "Ask Buna", exact: true }).click()
	const frame = page.getByRole(phone(page) ? "dialog" : "complementary", { name: "Ask Buna" })
	const composer = frame.getByRole("textbox", { name: "Ask Buna" })
	await expect(composer).toHaveValue(first)
	// Typed in Ask, it is in the +.
	await composer.fill(second)
	await frame.getByRole("button", { name: /^Close/ }).click()
	await expect(frame).toHaveCount(0)
	await goRoom(page, "Shopping")
	const again = await plusDoors(page, "Shopping")
	await expect(again.sheet.getByRole("textbox", { name: "Ask Buna" })).toHaveValue(second)
	await closePlus(page, again.sheet)
	// And the Chat room holds the same words; nothing was sent.
	await page.goto("/chat")
	await expect(page.getByRole("textbox", { name: "Ask Buna" })).toHaveValue(second)
	await expect(page.getByRole("list", { name: "Conversation" }).getByText(first)).toHaveCount(0)
})

test("5. desktop: C is the + on a room and Cook on a Read; ⌘K shows its groups and goes places", async ({
	page,
}) => {
	test.skip(phone(page), "⌘K and single letters are desktop accelerators")
	await page.goto("/plan")
	await goRoom(page, "Library")
	await page.keyboard.press("c")
	const plus = page.getByRole("dialog", { name: "Library" })
	await expect(plus).toBeVisible()
	await page.keyboard.press("Escape")
	await expect(plus).toHaveCount(0)

	// On a Read page the palette offers the recipe's own verbs beside the rooms.
	await (await findInLibrary(page, "Lemony chickpea stew")).click()
	await expect(page.getByRole("heading", { level: 1, name: "Lemony chickpea stew" })).toBeVisible()
	await expect(page.getByRole("button", { name: "Recipe actions" })).toBeVisible()
	await page.keyboard.press("ControlOrMeta+k")
	const palette = page.getByRole("dialog", { name: "Search and commands" })
	await expect(palette).toBeVisible()
	for (const group of ["Actions", "Go to", "Plan", "Cooking"])
		await expect(palette.getByRole("group", { name: group })).toBeVisible()
	await expect(
		palette.getByRole("group", { name: "Go to" }).getByRole("option", { name: "Shopping" }),
	).toBeVisible()
	await expect(
		palette.getByRole("group", { name: "Cooking" }).getByRole("option", { name: /Start cooking/ }),
	).toBeVisible()
	await page.keyboard.press("Escape")
	await expect(palette).toHaveCount(0)

	// C on the open Read is Cook, not the +.
	await page.keyboard.press("c")
	await expect(page).toHaveURL(/\/recipes\/[^/]+\/cook/)
	await expect(page.getByText(/Warm the olive oil/).first()).toBeVisible()
	await expect(page.getByRole("dialog", { name: "Recipe" })).toHaveCount(0)

	// The palette runs a navigation from anywhere, Cook included.
	await page.keyboard.press("ControlOrMeta+k")
	await expect(palette.getByPlaceholder("Go to a page or run a command")).toBeFocused()
	await page.keyboard.type("shopping")
	await palette.getByRole("option", { name: "Shopping", exact: true }).click()
	await expect(page).toHaveURL(/\/shopping$/)
	await expect(palette).toHaveCount(0)
	// The URL can settle before the room does: Shopping is drawn and Cook is gone.
	await expect(page.getByRole("heading", { level: 1, name: "Shopping" })).toBeVisible()
	await expect(page.getByText(/Warm the olive oil/)).toHaveCount(0)
})

test("6. one units lens: a pick in Settings is what Shopping and a Read page show", async ({
	page,
}) => {
	const units = (lens: "Original" | "Metric" | "US") =>
		page.getByRole("tablist", { name: "Units" }).getByRole("tab", { name: lens })
	/** A Shopping line by name, case-blind (the backend may title-case it). */
	const line = (name: string) =>
		page
			.getByRole("button", { name: new RegExp(`^${name}, `, "i") })
			.and(page.locator("[data-line]"))
	const spinach = (amount: string) =>
		page.getByRole("button", { name: new RegExp(`^Spinach, ${amount.replace(".", "\\.")}$`, "i") })

	await page.goto("/settings/general")
	await units("US").click()
	await expect(units("US")).toHaveAttribute("aria-selected", "true")

	await goRoom(page, "Shopping")
	await expect(page.getByRole("button", { name: "Units: US" })).toBeVisible()
	await expect(line("Greek yoghurt")).toHaveAccessibleName(/, 8\.8 oz$/)

	await (await findInLibrary(page, "Lemony chickpea stew")).click()
	await expect(page.getByRole("button", { name: "Units, US" })).toBeVisible()
	await expect(spinach("7.1 oz")).toBeVisible()

	// Back to Metric in Settings: both follow.
	await page.goto("/settings/general")
	await units("Metric").click()
	await expect(units("Metric")).toHaveAttribute("aria-selected", "true")
	await goRoom(page, "Shopping")
	await expect(page.getByRole("button", { name: "Units: Metric" })).toBeVisible()
	await expect(line("Greek yoghurt")).toHaveAccessibleName(/, 250 g$/)
	await (await findInLibrary(page, "Lemony chickpea stew")).click()
	await expect(page.getByRole("button", { name: "Units, Metric" })).toBeVisible()
	await expect(spinach("200 g")).toBeVisible()
})
