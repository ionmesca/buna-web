// The Plan in real Chromium on the fake backend, driven through the runner the way the app drives
// it: every menu and sheet opens from the control a person clicks, and a failed widening of the
// window keeps the rows on screen, says so, and Retry carries on to week three.
import "@/design-system/styles/app.css"
import { act, StrictMode, useState } from "react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { cdp, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import {
	type Ack,
	ActionsProvider,
	createRegistry,
	createRunner,
	type Runner,
	undoRun,
} from "@/actions"
import { api, BackendProvider, type BackendRuntime } from "@/backend"
import { realClock } from "@/backend/clock"
import {
	createFakeBackend,
	createScriptedChat,
	type FakeBackend,
	type FakeContext,
	fakeHandlers,
} from "@/backend/fake"
import { createFakeAuth } from "@/backend/fake/fakeAuth"
import { observeConnection } from "@/backend/query"
import { createScreenContext, ScreenContextProvider } from "@/context"
import { createToaster, showToast, Toaster } from "@/design-system/components/Toast"
import { addDays, dayOf, monthDay, relativeDay } from "@/lib/days"
import { noteChanged } from "@/lib/just-changed"
import { seedHousehold } from "../../../../fixtures/household"
import { pickerRecipeFakes, type SeededPlan, seedPlan } from "../../../../fixtures/household/plan"
import { seedClaimedInstance } from "../../../../fixtures/household/session"
import { MealRead, PlanScreen, planActions } from "../index"
import type { PlanSearch, PlanSearchPatch } from "../search"

let TODAY = dayOf(Date.now())
const UPCOMING = "mealSlots:listUpcomingCalendar"

function runtimeFor(fake: FakeBackend): BackendRuntime {
	return {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({
			users: [{ email: "ana@example.com", password: "x", name: "Ana" }],
			signedInAs: "ana@example.com",
		}),
		chat: createScriptedChat(() => {
			throw new Error("no chat here")
		}),
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
}

/** A switch on the calendar read: while on, any window past the first week fails. */
const widening = { fails: false }
/** The `to` of every calendar read, in order. */
const asked: string[] = []
const upcoming = fakeHandlers[UPCOMING] as (ctx: FakeContext, args: { to: string }) => unknown

async function mount(
	initial: PlanSearch | ((plan: SeededPlan) => PlanSearch) = {},
	{
		readBeside = false,
		strict = false,
		pageRecipe,
		world,
		latencyMs,
	}: {
		readBeside?: boolean
		strict?: boolean
		/** Read the meal as a page link that names this recipe (`/recipes/<id>?slot=`). */
		pageRecipe?: (plan: SeededPlan) => string
		/** How long each answer takes. */
		latencyMs?: number
		/** More of the household's world before the Plan mounts. */
		world?: (fake: FakeBackend, household: ReturnType<typeof seedHousehold>) => void
	} = {},
) {
	const fake = createFakeBackend({
		latencyMs,
		handlers: {
			...pickerRecipeFakes,
			...fakeHandlers,
			[UPCOMING]: (ctx: FakeContext, args: { from: string; to: string }) => {
				asked.push(args.to)
				if (widening.fails && args.to > addDays(TODAY, 7)) throw new Error("Network went away")
				return upcoming(ctx, args)
			},
		},
	})
	const household = seedHousehold(fake.db)
	const plan = seedPlan(fake.db, household, TODAY)
	world?.(fake, household)
	const search = typeof initial === "function" ? initial(plan) : initial
	let runner: Runner
	const screen = createScreenContext()
	const toasts = createToaster()
	const acks = {
		show(ack: Ack) {
			if (ack.kind === "pending") return
			const undo = ack.undo
			showToast(
				{
					message: ack.message,
					actionLabel: undo ? "Undo" : undefined,
					onAction: undo
						? () => void runner.run(undo.name, undo.input, { source: "pointer" })
						: undefined,
				},
				toasts,
			)
		},
	}
	runner = createRunner({
		registry: createRegistry([...planActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
		acks,
	})
	const navigations: string[] = []
	let patchSearch: (patch: PlanSearchPatch) => void
	function Screen() {
		const [current, setSearch] = useState<PlanSearch>(search)
		// Like the route: merge the patch, and an undefined value removes the key.
		const onSearch = (patch: PlanSearchPatch) =>
			setSearch(
				(prev) =>
					Object.fromEntries(
						Object.entries({ ...prev, ...patch }).filter(([, value]) => value !== undefined),
					) as PlanSearch,
			)
		patchSearch = onSearch
		// Like the route on desktop: the meal being read sits beside the list.
		const [slotId, dishId] = current.read?.split(":") ?? []
		return (
			<div className={slotId ? "grid grid-cols-2" : undefined}>
				<PlanScreen
					search={current}
					onSearch={onSearch}
					navigate={(to) => navigations.push(to)}
					onRead={readBeside ? (read) => onSearch({ read, meal: undefined }) : undefined}
				/>
				{slotId ? (
					<MealRead
						key={current.read}
						slotId={slotId}
						dishId={dishId}
						recipe={pageRecipe?.(plan)}
						layout="pane"
						onClose={() => onSearch({ read: undefined })}
					/>
				) : null}
			</div>
		)
	}
	const { unmount } = await render(
		<BackendProvider runtime={runtimeFor(fake)}>
			<ScreenContextProvider store={screen}>
				<ActionsProvider runner={runner}>
					<Screen />
					<Toaster toaster={toasts} />
				</ActionsProvider>
			</ScreenContextProvider>
		</BackendProvider>,
		{ wrapper: strict ? StrictMode : undefined },
	)
	return {
		fake,
		plan,
		navigations,
		screen,
		unmount,
		// A route search change keeps PlanScreen alive while its keyed rows remount.
		reroute: async (patch: PlanSearchPatch) => {
			await act(() => patchSearch(patch))
		},
	}
}

const meal = (title: string) => page.getByRole("button", { name: `Meal options, ${title}` }).first()

// Read again for each test: a run that passes midnight would seed yesterday's Plan.
beforeEach(() => {
	TODAY = dayOf(Date.now())
})

afterEach(() => {
	widening.fails = false
	asked.length = 0
})

test("a failed widening keeps the rows, says so, and Retry carries on to week three", async () => {
	await page.viewport(390, 1700)
	widening.fails = true
	await mount()
	await expect.element(meal("Lentil and squash soup")).toBeVisible()
	// All of the first week is in view, so is its end: the window widens by itself.
	await expect.element(page.getByText("Couldn't load more days")).toBeVisible()
	// Rolled back: the first week is still on screen, nothing from beyond it.
	await expect.element(meal("Miso glazed salmon")).toBeVisible()
	expect(page.getByText("Slow roast lamb shoulder").elements()).toHaveLength(0)
	widening.fails = false
	await page.getByRole("button", { name: "Retry" }).click()
	await expect.poll(() => page.getByText("Couldn't load more days").elements().length).toBe(0)
	// Week two is empty, so reaching its end widens again, to the lamb in week three.
	const lamb = page.getByText("Slow roast lamb shoulder")
	for (let i = 0; i < 6 && lamb.elements().length === 0; i++) {
		page.getByTestId("plan-reach").elements()[0]?.scrollIntoView()
		await new Promise((resolve) => setTimeout(resolve, 150))
	}
	await expect.element(lamb).toBeVisible()
})

for (const [width, height] of [
	[1440, 1500],
	[390, 1700],
] as const)
	test(`a short Plan opens quietly at ${width}: its end in view looks ahead in three asks, with no loading row`, async () => {
		await page.viewport(width, height)
		// Slower than the placeholder's grace, like the live backend.
		await mount({}, { latencyMs: 250 })
		// The Plan's own first load has its skeleton; count only what comes after the first week.
		await expect.element(meal("Miso glazed salmon")).toBeVisible()
		const lamb = page.getByText("Slow roast lamb shoulder")
		const end = page.getByRole("button", { name: "Ask Buna to plan ahead" })
		let flashes = 0
		let early = 0
		const watch = new MutationObserver((records) => {
			if (end.elements().length && !lamb.elements().length) early++
			for (const record of records)
				for (const node of record.addedNodes)
					if (node instanceof Element && node.querySelector("[data-skeleton]")) flashes++
		})
		watch.observe(document.body, { childList: true, subtree: true })
		try {
			// Week two is empty, so the third ask goes all the way out and finds the lamb in week three.
			await expect.element(lamb.first()).toBeInTheDocument()
			await expect.element(end).toBeInTheDocument()
			await new Promise((resolve) => setTimeout(resolve, 1000))
			expect(asked).toEqual([addDays(TODAY, 7), addDays(TODAY, 14), addDays(TODAY, 26 * 7)])
			expect(flashes).toBe(0)
			// The end comes once, under the last meal, never where a later one is about to land.
			expect(early).toBe(0)
		} finally {
			watch.disconnect()
		}
	})

test("scrolled down to the end, a slow week shows its placeholder row until it lands", async () => {
	// Short enough that the first week's end starts out of view.
	await page.viewport(390, 420)
	await mount({}, { latencyMs: 400 })
	await expect.element(meal("Miso glazed salmon")).toBeVisible()
	await new Promise((resolve) => setTimeout(resolve, 300))
	// Nothing was reached without a scroll.
	expect(asked).toEqual([addDays(TODAY, 7)])
	page.getByTestId("plan-reach").element().scrollIntoView()
	await expect.poll(() => document.querySelector("[data-skeleton]")).not.toBeNull()
	await expect.element(page.getByText("Slow roast lamb shoulder").first()).toBeInTheDocument()
	await expect.poll(() => document.querySelector("[data-skeleton]")).toBeNull()
})

test("Retry after a failed widening shows its placeholder row while it asks again", async () => {
	await page.viewport(1440, 1500)
	widening.fails = true
	await mount({}, { latencyMs: 400 })
	const retry = page.getByRole("button", { name: "Retry" })
	await expect.element(retry).toBeVisible()
	expect(document.querySelector("[data-skeleton]")).toBeNull()
	widening.fails = false
	await retry.click()
	await expect.poll(() => document.querySelector("[data-skeleton]")).not.toBeNull()
	await expect.element(page.getByText("Slow roast lamb shoulder").first()).toBeInTheDocument()
	await expect.poll(() => document.querySelector("[data-skeleton]")).toBeNull()
})

test("the meal menu opens from its button and from a right-click on the row", async () => {
	await page.viewport(1440, 900)
	await mount()
	await page.getByRole("button", { name: "More for Miso glazed salmon" }).first().click()
	const menu = page.getByRole("menu")
	await expect.element(menu.getByRole("menuitem", { name: "Keep this meal" })).toBeVisible()
	await expect.element(menu.getByRole("menuitem", { name: "Swap this meal" })).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.poll(() => page.getByRole("menu").elements().length).toBe(0)
	await page
		.getByRole("link", { name: /^Miso glazed salmon/ })
		.first()
		.click({ button: "right" })
	await expect.element(page.getByRole("menuitem", { name: "Keep this meal" })).toBeVisible()
	await page.getByRole("menuitem", { name: "Keep this meal" }).click()
	await expect
		.element(page.getByRole("link", { name: /^Miso glazed salmon/ }).first())
		.toHaveAccessibleName(/Tomorrow, Dinner, Planned$/)
})

/** One finger, held still on a meal (Chromium's own long press), in the test page's coordinates. */
async function hold(title: string, ms: number) {
	const at = page
		.getByRole("link", { name: new RegExp(`^${title}`) })
		.first()
		.element()
		.getBoundingClientRect()
	const frame = window.frameElement?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, 0)
	const scale = frame.width / innerWidth
	const finger = { x: at.left + 120, y: at.top + at.height / 2 }
	const devtools = cdp() as unknown as {
		send(method: string, params: Record<string, unknown>): Promise<unknown>
	}
	const touch = (type: string, points: Array<{ x: number; y: number }>) =>
		devtools.send("Input.dispatchTouchEvent", { type, touchPoints: points })
	await touch("touchStart", [{ x: frame.x + finger.x * scale, y: frame.y + finger.y * scale }])
	await new Promise((resolve) => setTimeout(resolve, ms))
	return { finger, lift: () => touch("touchEnd", []) }
}

for (const ms of [700, 1500])
	test(`a finger held ${ms} ms on a meal opens its menu there, and lifting it does nothing else`, async () => {
		await page.viewport(390, 844)
		const { navigations } = await mount()
		await expect.element(meal("Miso glazed salmon")).toBeVisible()
		const { finger, lift } = await hold("Miso glazed salmon", ms)
		const menu = page.getByRole("menu")
		await expect.element(menu.getByRole("menuitem", { name: "Keep this meal" })).toBeVisible()
		const box = menu.element().getBoundingClientRect()
		// At the finger: its left edge there, and the finger beside it, not a corner of the screen.
		expect(Math.abs(box.left - finger.x)).toBeLessThan(24)
		expect(finger.y).toBeGreaterThan(box.top - 24)
		expect(finger.y).toBeLessThan(box.bottom + 24)
		const clicked = vi.fn()
		window.addEventListener("click", clicked, { capture: true, once: true })
		await lift()
		// Longer than the browser takes to turn a lift into a click.
		await new Promise((resolve) => setTimeout(resolve, 400))
		await expect.element(menu).toBeVisible()
		window.removeEventListener("click", clicked, { capture: true })
		// Nor does a click the browser sends late. A lift makes one at most, so not after its own.
		if (clicked.mock.calls.length === 0) {
			const late = new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })
			page
				.getByRole("link", { name: /^Miso glazed salmon/, includeHidden: true })
				.first()
				.element()
				.dispatchEvent(late)
			expect(late.defaultPrevented).toBe(true)
		}
		expect(navigations).toEqual([])
		expect(window.getSelection()?.toString()).toBe("")
		await menu.getByRole("menuitem", { name: "Move to another day" }).click()
		await expect
			.element(page.getByRole("dialog", { name: "Move Miso glazed salmon" }))
			.toBeVisible()
	})

test("the meal menu keeps its three groups apart: what happens to the meal, its recipe, Remove", async () => {
	await page.viewport(1440, 900)
	await mount()
	await page.getByRole("button", { name: "More for Miso glazed salmon" }).first().click()
	const rows = page
		.getByRole("menu")
		.element()
		.querySelectorAll("[role=menuitem], [role=separator]")
	const groups = Array.from(rows, (row) =>
		row.getAttribute("role") === "separator" ? "|" : row.textContent,
	)
		.join(",")
		.split(",|,")
	expect(groups).toHaveLength(3)
	expect(groups.slice(1)).toEqual(["View recipe", "Remove from plan"])
})

test("marked cooked, the meal sheet asks how it was in place, and the keyboard goes on there", async () => {
	await page.viewport(390, 844)
	await mount((plan) => ({ meal: plan.slots.todayDinner }))
	const sheet = page.getByTestId("resolve-sheet")
	const cooked = sheet.getByRole("button", { name: "Mark as cooked" })
	await expect.element(cooked).toBeVisible()
	// The sheet takes the focus as it opens; only then does the keyboard go on in it.
	await expect.poll(() => sheet.element().contains(document.activeElement)).toBe(true)
	;(cooked.element() as HTMLElement).focus()
	await userEvent.keyboard("{Enter}")
	await expect.element(sheet.getByRole("group", { name: "How was it?" })).toBeVisible()
	// The old decisions are gone at once for the keyboard and the screen reader.
	for (const old of sheet.getByRole("button", { name: "Skip this meal" }).elements())
		expect(old.closest("[inert]")).not.toBeNull()
	await userEvent.keyboard("{Tab}")
	await expect.element(sheet.getByRole("button", { name: "Loved it", exact: true })).toHaveFocus()
})

test("an add that fails gives the sheet back as it was: the search, its results and the day", async () => {
	await page.viewport(390, 844)
	const { fake } = await mount({ sheet: "add-meal" })
	const sheet = page.getByTestId("add-meal-sheet")
	await sheet.getByRole("textbox").fill("Leftovers")
	await sheet.getByRole("button", { name: /^Meal type: / }).click()
	await sheet.getByRole("button", { name: "Lunch", exact: true }).click()
	fake.failNext("mealSlots:replaceSlot", new Error("Network went away"))
	const release = fake.hold()
	const add = sheet.getByRole("button", { name: "Add Leftovers as a quick meal" })
	;(add.element() as HTMLElement).focus()
	await userEvent.keyboard("{Enter}")
	await expect.element(sheet.getByRole("status", { name: /^Adding Leftovers/ })).toBeVisible()
	// The row it was on is out of reach now, so focus waits on the sheet.
	await expect.element(page.getByRole("dialog", { name: "Add a meal" })).toHaveFocus()
	// Nothing under it can be pressed twice, and the way out stays.
	expect(sheet.getByRole("textbox").element().closest("[inert]")).not.toBeNull()
	await expect.element(sheet.getByRole("button", { name: "Close" })).toBeVisible()
	release()
	await expect.poll(() => sheet.getByRole("status").elements().length).toBe(0)
	expect(sheet.getByRole("textbox").element().closest("[inert]")).toBeNull()
	await expect.element(sheet.getByRole("textbox")).toHaveValue("Leftovers")
	await expect.element(sheet.getByRole("textbox")).toHaveFocus()
	await expect.element(sheet.getByRole("button", { name: "Meal type: Lunch" })).toBeVisible()
})

test("a recipe's add that fails gives focus back to its button, unless it has moved to the way out", async () => {
	await page.viewport(1440, 900)
	const { fake } = await mount((plan) => ({ sheet: "add-meal", recipe: plan.recipes.lamb }))
	const sheet = page.getByTestId("add-meal-sheet")
	const add = sheet.getByRole("button", { name: "Add to plan" })
	const failing = async (meanwhile = async () => {}) => {
		await expect.element(add).toBeVisible()
		fake.failNext("mealSlots:replaceSlot", new Error("Network went away"))
		const release = fake.hold()
		;(add.element() as HTMLElement).focus()
		await userEvent.keyboard("{Enter}")
		await expect.element(sheet.getByRole("status", { name: /^Adding/ })).toBeVisible()
		await meanwhile()
		release()
		await expect.poll(() => sheet.getByRole("status").elements().length).toBe(0)
	}
	await failing()
	await expect.element(add).toHaveFocus()
	await failing(() => userEvent.keyboard("{Tab}"))
	await expect.element(sheet.getByRole("button", { name: "Close" })).toHaveFocus()
})

test("the filters open from the funnel and narrow the rows to what is chosen", async () => {
	await page.viewport(1440, 900)
	await mount()
	await expect.element(meal("Lentil and squash soup")).toBeVisible()
	await page.getByRole("button", { name: "Filters" }).click()
	await page.getByRole("button", { name: "Breakfast", exact: true }).click()
	await userEvent.keyboard("{Escape}")
	await expect.element(page.getByRole("button", { name: "Filters, 1 applied" })).toBeVisible()
	await expect.poll(() => page.getByText("Lentil and squash soup").elements().length).toBe(0)
	// Each row's body is named "Title, day, Meal, Status"; only breakfasts are left.
	const names = Array.from(document.querySelectorAll("[data-meal]"), (row) =>
		row.querySelector("a, button")?.getAttribute("aria-label"),
	)
	expect(names.length).toBeGreaterThan(0)
	for (const name of names) expect(name).toMatch(/, Breakfast, /)
})

test("the meal sheet opens from the circle, and Swap opens the agent's alternatives", async () => {
	await page.viewport(390, 844)
	await mount()
	await meal("Miso glazed salmon").click()
	const sheet = page.getByTestId("resolve-sheet")
	await expect.element(sheet.getByRole("button", { name: "Keep this meal" })).toBeVisible()
	await sheet.getByRole("button", { name: "Swap this meal" }).click()
	const drawer = page.getByTestId("swap-drawer")
	await expect.element(drawer.getByText("Instead of this meal")).toBeVisible()
	await expect.element(drawer.getByTestId("swap-option-0")).toBeVisible()
	// Nothing reads as chosen before a tap: focus starts on the drawer's title, not an option.
	await expect.element(drawer.getByRole("heading", { name: "Instead of this meal" })).toHaveFocus()
})

test("a failed read after the Plan loaded says so, and Retry brings the meals back", async () => {
	await page.viewport(390, 844)
	const { fake } = await mount()
	await expect.element(meal("Lentil and squash soup")).toBeVisible()
	// The live read runs again and fails: not a widening, so the Plan says so.
	fake.failQuery(UPCOMING, new Error("Network went away"))
	fake.refresh()
	await expect.element(page.getByText("Couldn't load your plan")).toBeVisible()
	fake.failQuery(UPCOMING, undefined)
	await page.getByRole("button", { name: "Retry" }).click()
	await expect.element(meal("Lentil and squash soup")).toBeVisible()
})

test("a link to a meal weeks ahead widens the Plan until its sheet can open", async () => {
	await page.viewport(390, 844)
	await mount((plan) => ({ meal: plan.slots.weekThree }))
	const sheet = page.getByTestId("resolve-sheet")
	await expect.element(sheet.getByText("Slow roast lamb shoulder")).toBeVisible()
})

test("a filter that no meal matches is ticked in the list and can be unticked there", async () => {
	await page.viewport(1440, 900)
	await mount({ filter: "slot:snack" })
	await page.getByRole("button", { name: "Filters, 1 applied" }).click()
	const snack = page.getByRole("button", { name: "Snack", exact: true })
	await expect.element(snack).toHaveAttribute("aria-pressed", "true")
	await snack.click()
	await expect.element(snack).toHaveAttribute("aria-pressed", "false")
	await expect.element(snack).toHaveFocus()
	await userEvent.keyboard("{Escape}")
	await expect.element(page.getByRole("button", { name: "Filters", exact: true })).toBeVisible()
	await expect.element(meal("Lentil and squash soup")).toBeVisible()
})

/** The meal titles the Plan publishes for the agent's read tools. */
const published = (screen: ReturnType<typeof createScreenContext>) =>
	((screen.read().data as { "plan-meals"?: Array<{ title: string }> })["plan-meals"] ?? []).map(
		(m) => m.title,
	)

test("on History the agent reads History's meals, marked untrusted", async () => {
	await page.viewport(390, 844)
	const { screen } = await mount({ tab: "history" })
	await expect.poll(() => published(screen)).toContain("Pizza night")
	expect(published(screen)).not.toContain("Miso glazed salmon")
	// Titles can come from imported recipes.
	expect(screen.read().untrusted).toBe(true)
})

test("filtered, the agent reads only the meals that match", async () => {
	await page.viewport(390, 844)
	const { screen } = await mount({ filter: "slot:breakfast" })
	await expect.poll(() => published(screen)).toEqual(["Yoghurt and berry bowls"])
})

test("when widening for a linked meal fails with nothing ahead on screen, Retry is still offered", async () => {
	await page.viewport(390, 844)
	widening.fails = true
	await mount((plan) => ({ meal: plan.slots.weekThree, filter: "slot:breakfast" }))
	await expect.element(page.getByText("Couldn't load more days")).toBeVisible()
	widening.fails = false
	await page.getByRole("button", { name: "Retry" }).click()
	await expect
		.element(page.getByTestId("resolve-sheet").getByText("Slow roast lamb shoulder"))
		.toBeVisible()
})

test("opened again, the setup card stands above the meals before the backend answers", async () => {
	const world = (fake: FakeBackend, household: ReturnType<typeof seedHousehold>) =>
		void seedClaimedInstance(fake.db, household, { now: Date.now() })
	const card = page.getByRole("heading", { name: "Set up this Buna" })
	localStorage.clear()
	const first = await mount({}, { world })
	await expect.element(card).toBeVisible()
	await expect
		.poll(() => Object.keys(localStorage).some((key) => key.includes("setupStatus")))
		.toBe(true)
	await first.unmount()
	await mount({}, { world, latencyMs: 60_000 })
	await expect.element(meal("Lentil and squash soup")).toBeVisible()
	await expect.element(card).toBeVisible()
})

test("a meal opens on its name and its day while more of the Plan is still being read", async () => {
	await page.viewport(1280, 800)
	await mount({}, { readBeside: true, latencyMs: 300 })
	const soup = page.getByRole("link", { name: /^Lentil and squash soup, / })
	await expect.element(soup).toBeVisible()
	await act(() => (soup.element() as HTMLElement).click())
	const pane = page.getByRole("article")
	expect(pane.getByRole("heading", { level: 1 }).elements()).toHaveLength(1)
	// The meal's own words come with the recipe, not after it: nothing under them moves.
	await expect.element(pane.getByRole("button", { name: "Recipe actions" })).toBeVisible()
	expect(pane.getByText("Today · Dinner", { exact: true }).elements()).toHaveLength(1)
})

test("a meal swapped since the Plan opened opens on the dish the list shows, never on the old one", async () => {
	await page.viewport(1280, 800)
	const { fake, plan } = await mount({}, { readBeside: true, latencyMs: 300 })
	await expect.element(meal("Lentil and squash soup")).toBeVisible()
	const [dish] = (fake.db.get(plan.slots.todayDinner)?.dishes ?? []) as Array<{ dishId: string }>
	fake.db.patch(plan.slots.todayDinner, {
		dishes: [{ ...dish, recipeId: plan.recipes.salmon }],
		recipeId: plan.recipes.salmon,
	})
	fake.refresh()
	const today = page.getByRole("list", { name: /^Today/ })
	const salmon = today.getByRole("link", { name: /^Miso glazed salmon, / })
	await expect.element(salmon).toBeVisible()
	await act(() => (salmon.element() as HTMLElement).click())
	const title = page.getByRole("article").getByRole("heading", { level: 1 })
	expect(title.elements().map((h) => h.textContent)).toEqual(["Miso glazed salmon"])
})

test("the instance owner's unfinished setup tops Upcoming, folded on a phone, and stays off History", async () => {
	await page.viewport(390, 844)
	// Ana claimed this self-hosted install and has set nothing up yet.
	await mount(
		{},
		{ world: (fake, household) => seedClaimedInstance(fake.db, household, { now: Date.now() }) },
	)
	const card = page.getByRole("heading", { name: "Set up this Buna" })
	await expect.element(card).toBeVisible()
	await expect.element(meal("Lentil and squash soup")).toBeVisible()
	const today = page.getByRole("heading", { name: /^Today/ }).element()
	expect(
		card.element().compareDocumentPosition(today) & Node.DOCUMENT_POSITION_FOLLOWING,
	).toBeTruthy()
	// On a phone the card folds to its progress and the next step, so tonight is above the fold.
	const setup = page.getByRole("region", { name: "Set up this Buna" })
	await expect.element(setup.getByText(/^Turn on Ask Buna/)).toBeVisible()
	await expect.element(setup.getByText("You own this Buna")).not.toBeVisible()
	await expect.element(setup.getByText("Turn on voice")).not.toBeVisible()
	expect(today.getBoundingClientRect().top).toBeLessThan(window.innerHeight)
	const more = setup.getByRole("button", { name: "Show every step" })
	await expect.element(more).toHaveAttribute("aria-expanded", "false")
	await more.click()
	await expect.element(more).toHaveAttribute("aria-expanded", "true")
	await expect.element(setup.getByText("You own this Buna")).toBeVisible()
	await expect.element(setup.getByText("Invite your household")).toBeVisible()
	await more.click()
	await expect.element(setup.getByText("Turn on voice")).not.toBeVisible()
	// A wide window has the room: every step shows and there is nothing to unfold.
	await page.viewport(1440, 900)
	await expect.element(setup.getByText("Turn on voice")).toBeVisible()
	await expect.element(setup.getByText("You own this Buna")).toBeVisible()
	await expect.poll(() => more.elements().length).toBe(0) // hidden from the accessibility tree too
	await page.getByRole("tab", { name: "History" }).click()
	await expect
		.poll(() => page.getByRole("heading", { name: "Set up this Buna" }).elements())
		.toHaveLength(0)
})

test.each([390, 1280])(
	"on a Plan that asks for a dinner, unfinished setup is one line at %i px",
	async (width) => {
		await page.viewport(width, 844)
		await mount(
			{},
			{
				world: (fake, household) => {
					seedClaimedInstance(fake.db, household, { now: Date.now() })
					for (const slot of fake.db.all("mealSlots")) fake.db.delete(slot._id)
				},
			},
		)
		await expect.element(page.getByTestId("dinner-ask")).toBeVisible()
		const setup = page.getByRole("region", { name: "Set up this Buna" })
		await expect.element(setup.getByText(/ of \d done$/)).toBeVisible()
		await expect.element(setup.getByText("Turn on voice")).not.toBeVisible()
		await expect.element(setup.getByText(/^Turn on Ask Buna/)).not.toBeVisible()
		await setup.getByRole("button", { name: "Show every step" }).click()
		await expect.element(setup.getByText("Turn on voice")).toBeVisible()
	},
)

test("beside the list, a meal's recipe reads in the pane with the meal's verbs, and its row is current", async () => {
	await page.viewport(1440, 900)
	const { navigations } = await mount({}, { readBeside: true })
	const soup = page.getByRole("link", { name: /^Lentil and squash soup, / })
	await soup.click()
	expect(navigations).toEqual([])
	await expect.element(soup).toHaveAttribute("aria-current", "true")
	const pane = page.getByRole("article")
	await expect
		.element(pane.getByRole("heading", { level: 1, name: "Lentil and squash soup" }))
		.toBeVisible()
	await expect.element(pane.getByText("Today · Dinner", { exact: true })).toBeVisible()
	await pane.getByRole("button", { name: "Recipe actions" }).click()
	await expect.element(page.getByRole("menuitem", { name: "Mark as cooked" })).toBeVisible()
	await expect.element(page.getByRole("menuitem", { name: "Skip this meal" })).toBeVisible()
	await userEvent.keyboard("{Escape}")
	// Swap is a choice: the agent's alternatives open, nothing is swapped yet.
	await pane.getByRole("button", { name: "Swap this meal" }).click()
	await expect.element(page.getByTestId("swap-drawer")).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.element(page.getByTestId("swap-drawer")).not.toBeInTheDocument()
	await expect
		.element(pane.getByRole("heading", { level: 1, name: "Lentil and squash soup" }))
		.toBeVisible()
	await pane.getByRole("button", { name: "Close" }).click()
	await expect.element(pane).not.toBeInTheDocument()
	await expect.element(soup).not.toHaveAttribute("aria-current")
})

test("a page link whose meal now holds another recipe offers none of the meal's verbs", async () => {
	await page.viewport(1440, 900)
	// The link names the salmon, but tonight's dinner (the link's meal) holds the soup.
	const { screen, fake } = await mount((plan) => ({ read: plan.slots.todayDinner }), {
		pageRecipe: (plan) => plan.recipes.salmon,
	})
	const pane = page.getByRole("article")
	await expect
		.element(pane.getByRole("heading", { level: 1, name: "Miso glazed salmon" }))
		.toBeVisible()
	await expect.element(pane.getByRole("button", { name: "Mark as cooked" })).not.toBeInTheDocument()
	await expect.element(pane.getByRole("button", { name: "Swap this meal" })).not.toBeInTheDocument()
	await expect.element(pane.getByText("Today · Dinner", { exact: true })).not.toBeInTheDocument()
	// Cook (the button and the C key) reads the recipe on screen: no meal rides with it.
	await expect.poll(() => screen.read().data.recipe).toMatchObject({ title: "Miso glazed salmon" })
	expect(screen.read().data.recipe).not.toHaveProperty("slotId")
	// A later read that fails says so with a Retry, and the meal never rides with Cook again.
	fake.failQuery(UPCOMING, new Error("Network went away"))
	await fake.client.mutation(api.users.ensureMyHousehold, {}) // a no-op write: queries re-run
	await expect.element(page.getByText("Couldn't load this meal")).toBeVisible()
	expect(screen.read().data.recipe ?? {}).not.toHaveProperty("slotId")
	fake.failQuery(UPCOMING, undefined)
	await page.getByRole("button", { name: "Retry" }).last().click() // the pane's, after the list's
	await expect
		.element(pane.getByRole("heading", { level: 1, name: "Miso glazed salmon" }))
		.toBeVisible()
	await expect.element(pane.getByRole("button", { name: "Mark as cooked" })).not.toBeInTheDocument()
	await fake.settle()
	expect(screen.read().data.recipe).not.toHaveProperty("slotId")
})

test("opened with a recipe, the add-meal sheet asks only when, and Add to plan puts it there", async () => {
	await page.viewport(390, 844)
	await mount((plan) => ({ sheet: "add-meal", recipe: plan.recipes.lamb }))
	const sheet = page.getByTestId("add-meal-sheet")
	await expect.element(sheet.getByText("Slow roast lamb shoulder")).toBeVisible()
	// The when-picker, and no list to choose a recipe from.
	await expect.element(sheet.getByRole("button", { name: /^Day: / })).toBeVisible()
	expect(sheet.getByRole("textbox").elements()).toHaveLength(0)
	await sheet.getByRole("button", { name: /^Meal type: / }).click()
	await sheet.getByRole("button", { name: "Lunch", exact: true }).click()
	await sheet.getByRole("button", { name: "Add to plan" }).click()
	await expect.poll(() => page.getByTestId("add-meal-sheet").elements().length).toBe(0)
	await expect
		.element(
			page.getByRole("link", { name: /^Slow roast lamb shoulder, .*Lunch, Planned$/ }).first(),
		)
		.toBeVisible()
})

test("Mark as cooked on a meal's Read page cooks only the dish it shows: a swap that lands first is refused", async () => {
	await page.viewport(1440, 900)
	const { fake, plan } = await mount((plan) => ({ read: plan.slots.todayDinner }), {
		readBeside: true,
	})
	const pane = page.getByRole("article")
	await pane.getByRole("button", { name: "Recipe actions" }).click()
	const release = fake.hold()
	await page.getByRole("menuitem", { name: "Mark as cooked" }).click()
	// Another member swaps tonight's soup for the salmon before this write lands.
	const before = fake.db.get(plan.slots.todayDinner)
	const [dish] = (before?.dishes ?? []) as Array<{ dishId: string; recipeId: string }>
	fake.db.patch(plan.slots.todayDinner, {
		dishes: [{ ...dish, recipeId: plan.recipes.salmon }],
		recipeId: plan.recipes.salmon,
		updatedAt: Date.now() + 1000,
	})
	release()
	await expect
		.element(
			page.getByRole("listitem", {
				name: "Someone changed this dish, so it wasn't marked as cooked.",
			}),
		)
		.toBeVisible()
	await fake.settle()
	const after = fake.db.get(plan.slots.todayDinner)
	expect(after?.status).toBe("accepted")
	expect(fake.db.get(plan.recipes.salmon)?.timesMade ?? 0).toBe(0)
})

test("a second swap picked while the first is on its way is the one that stays", async () => {
	await page.viewport(390, 844)
	const { fake, plan } = await mount()
	const swapTo = async (from: string, option: string) => {
		await meal(from).click()
		await page.getByTestId("resolve-sheet").getByRole("button", { name: "Swap this meal" }).click()
		await page.getByTestId("swap-drawer").getByTestId(option).click()
		await expect.element(page.getByTestId("swap-drawer")).not.toBeInTheDocument()
	}
	const slot = plan.slots.tomorrowDinner
	const release = fake.hold()
	await swapTo("Miso glazed salmon", "swap-option-0")
	await swapTo(String(fake.db.get(plan.recipes.tofu)?.title), "swap-option-1")
	release()
	await fake.settle()
	expect(fake.db.get(slot)?.recipeId).toBe(plan.recipes.pasta)
})

test("a skipped meal still ahead goes back to the plan, and never claims it was cooked", async () => {
	await page.viewport(390, 844)
	await mount((plan) => ({ meal: plan.slots.skippedAhead }))
	const sheet = page.getByTestId("resolve-sheet")
	await expect.element(sheet.getByText("You skipped this")).toBeVisible()
	expect(sheet.getByRole("button", { name: "Mark as cooked" }).elements()).toHaveLength(0)
	await sheet.getByRole("button", { name: "Back to plan" }).click()
	await expect.poll(() => page.getByTestId("resolve-sheet").elements().length).toBe(0)
	await expect
		.element(page.getByRole("link", { name: /^Charred broccoli grain bowl, .*Planned$/ }).first())
		.toBeVisible()
})

for (const [width, height] of [
	[390, 844],
	[1440, 900],
] as const)
	test(`typing in Add a meal never moves the field, whatever the results (${width} px)`, async () => {
		await page.viewport(width, height)
		await mount({ sheet: "add-meal" })
		const sheet = page.getByTestId("add-meal-sheet")
		await expect.element(sheet.getByText("From your library")).toBeVisible()
		const field = sheet.getByRole("textbox", { name: "Search your library or type a meal" })
		// Read once the sheet has finished rising: still for a few frames, since before its first one
		// a sheet has no animations either.
		const settledTop = async () => {
			let still = 0
			while (still < 4) {
				await new Promise(requestAnimationFrame)
				const popup = sheet.element()
				const moving = popup.hasAttribute("data-starting-style") || popup.getAnimations().length > 0
				still = moving ? 0 : still + 1
			}
			return field.element().getBoundingClientRect().top
		}
		const before = await settledTop()
		await field.fill("zzzz")
		await expect.element(sheet.getByText("No recipe needed")).toBeVisible()
		expect(await settledTop()).toBe(before)
	})

test("the next seven days are all there: an add for each, an empty one as a clean plate, and one ask at the end", async () => {
	await page.viewport(1440, 1500)
	const { navigations } = await mount()
	const day = (name: string | RegExp) => page.getByRole("region", { name })
	await expect.element(day(/^Tomorrow/)).toBeVisible()
	// One line per dish: the day is the heading's, never the row's.
	await expect.element(day(/^Tomorrow/).getByText("Miso glazed salmon")).toBeVisible()
	expect(page.getByText("Tomorrow · Dinner").elements()).toHaveLength(0)
	// Day five has nothing on it yet: its plate takes a dinner on that day.
	const quiet = relativeDay(addDays(TODAY, 5), TODAY)
	await page.getByRole("button", { name: `${quiet}: nothing planned. Add a meal` }).click()
	const sheet = page.getByTestId("add-meal-sheet")
	await expect.element(sheet.getByRole("button", { name: `Day: ${quiet}` })).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.poll(() => page.getByTestId("add-meal-sheet").elements().length).toBe(0)
	// Every day has its own add.
	await page.getByRole("button", { name: "Add a meal on Tomorrow" }).click()
	await expect.element(sheet.getByRole("button", { name: "Day: Tomorrow" })).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.element(page.getByRole("button", { name: "Ask Buna to plan ahead" })).toBeVisible()
	expect(navigations).toEqual([])
})

test("on a phone the days are stickers over the list, and each opens its evening", async () => {
	await page.viewport(390, 844)
	const { navigations, plan } = await mount()
	const strip = page.getByRole("group", { name: "The coming evenings" })
	await expect.element(strip).toBeVisible()
	expect(strip.getByRole("button").elements()).toHaveLength(7)
	await strip.getByRole("button", { name: "Tomorrow: Miso glazed salmon, suggested" }).click()
	const evening = page.getByTestId("evening-sheet")
	await expect.element(evening.getByRole("heading", { name: "Tomorrow" })).toBeVisible()
	await expect.element(evening.getByText("Miso glazed salmon")).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.poll(() => evening.elements().length).toBe(0)
	// Tonight's dinner has its Cook under the thumb.
	await page.getByRole("link", { name: "Cook", exact: true }).click()
	expect(navigations).toEqual([
		expect.stringMatching(new RegExp(`/cook\\?slot=${plan.slots.todayDinner}`)),
	])
})

const PHOTO = "/art/table/plate.webp"
const CUTOUT = "/art/table/plate.webp"
for (const [what, cutoutUrl, onTable] of [
	["by itself", CUTOUT, ["/art/table/fork.webp", CUTOUT, "/art/table/knife.webp"]],
	["by its photo when its cut-out does not open", "/art/gone.webp", [PHOTO]],
] as const)
	test(`a dish is on its table ${what}`, async () => {
		await page.viewport(390, 844)
		const pictures = { imageUrl: PHOTO, thumbUrl: undefined, cutoutUrl }
		const world = ({ db }: FakeBackend) => {
			for (const { _id } of db.all("recipes")) db.patch(_id, pictures)
		}
		await mount({}, { world })
		await page.getByRole("button", { name: /^Today: Lentil/ }).click()
		const table = page.getByTestId("evening-sheet")
		await expect.element(table.getByText("Lentil and squash soup")).toBeVisible()
		await expect
			.poll(() =>
				[...table.element().querySelectorAll(".table-setting img")].map((image) =>
					image.getAttribute("src"),
				),
			)
			.toEqual(onTable)
	})

/** Tonight's soup clashes with an allergy. */
const clashing = (fake: FakeBackend) => {
	const dinners = fake.db.all("mealSlots").filter((slot) => slot.mealType === "dinner")
	const allergyClashes = [{ person: "Mia", allergy: "celery", ingredient: "1 l Vegetable stock" }]
	for (const { _id, dishes } of dinners.filter((slot) => slot.date === TODAY))
		fake.db.patch(_id, {
			dishes: (dishes as object[]).map((dish) => ({ ...dish, allergyClashes })),
		})
}

test("a dinner that clashes with an allergy says so in the list and on its table until a person says it is fine", async () => {
	await page.viewport(390, 844)
	await mount({}, { world: clashing })
	const row = page.getByRole("link", { name: /^Lentil and squash soup, .*allergy, Mia: celery/ })
	await expect.element(row).toBeVisible()
	await page.getByRole("button", { name: /^Today: Lentil/ }).click()
	const table = page.getByTestId("evening-sheet")
	await expect.element(table.getByText("Mia: celery")).toBeVisible()
	// Another dish is the first way out, and nothing says Cook yet.
	const swap = table.getByRole("button", { name: "Swap" }).element()
	const fine = table.getByRole("button", { name: "It's fine" })
	expect(swap.compareDocumentPosition(fine.element())).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
	expect(table.getByRole("link", { name: "Cook" }).elements()).toHaveLength(0)
	await fine.click()
	await expect.element(table.getByRole("link", { name: "Cook" })).toBeVisible()
	await expect.poll(() => page.getByText("Mia: celery").elements().length).toBe(0)
	await page.getByRole("button", { name: "Undo" }).click()
	await expect.element(table.getByText("Mia: celery")).toBeVisible()
})

/** Two dishes tonight, and both clash. */
const clashingTwice = (fake: FakeBackend) => {
	const tonight = fake.db
		.all("mealSlots")
		.find((slot) => slot.mealType === "dinner" && slot.date === TODAY)
	const [soup] = (tonight?.dishes ?? []) as Array<{ dishId: string }>
	const clash = (ingredient: string) => [{ person: "Mia", allergy: "celery", ingredient }]
	const other = fake.db.all("recipes").find((recipe) => recipe.title === "Miso glazed salmon")
	fake.db.patch(tonight?._id as string, {
		// Nothing to swap for, also once one of them is gone.
		alternatives: [],
		dishes: [
			{ ...soup, allergyClashes: clash("1 l Vegetable stock") },
			{ ...soup, dishId: "second", recipeId: other?._id, allergyClashes: clash("2 Celery sticks") },
		],
	})
}
const warned = (fake: FakeBackend) =>
	fake.db
		.all("mealSlots")
		.flatMap((slot) => slot.dishes as Array<{ allergyClashes?: unknown[] }>)
		.filter((dish) => dish.allergyClashes?.length).length

test("It's fine is a yes to one dish: a second tap, or a key held down, never says it to the next", async () => {
	await page.viewport(390, 844)
	const { fake } = await mount({}, { world: clashingTwice })
	await page.getByRole("button", { name: /^Today: / }).click()
	const table = page.getByTestId("evening-sheet")
	const fine = table.getByRole("button", { name: "It's fine" })
	await expect.element(fine).toBeVisible()
	const before = warned(fake)
	const button = () => fine.element() as HTMLElement
	button().click()
	await expect.poll(() => warned(fake)).toBe(before - 1)
	// The next dish is under the same finger now.
	for (const wait of [0, 150, 150]) {
		await new Promise((resolve) => setTimeout(resolve, wait))
		button().click()
	}
	await fake.settle()
	expect(warned(fake)).toBe(before - 1)
	// A key that repeats while it is held is no press at all.
	await new Promise((resolve) => setTimeout(resolve, 900))
	const held = new KeyboardEvent("keydown", {
		key: "Enter",
		repeat: true,
		bubbles: true,
		cancelable: true,
	})
	expect(button().dispatchEvent(held)).toBe(false)
	// Read, and said on purpose: gone, and the keyboard is on what there is to do now.
	button().focus()
	button().click()
	await expect.poll(() => warned(fake)).toBe(before - 2)
	await expect.poll(() => fine.elements().length).toBe(0)
	expect(table.element().contains(document.activeElement)).toBe(true)
	expect(document.activeElement?.textContent).toBe("Cook")
})

test("Remove takes one dish off the evening: a second tap never takes the one that came under it", async () => {
	await page.viewport(390, 844)
	const { fake } = await mount({}, { world: clashingTwice })
	const dishes = () => warned(fake)
	const before = dishes()
	await page.getByRole("button", { name: /^Today: / }).click()
	const table = page.getByTestId("evening-sheet")
	const remove = table.getByRole("button", { name: "Remove" })
	const press = () => (remove.element() as HTMLElement).click()
	press()
	await expect.poll(dishes).toBe(before - 1)
	for (const wait of [0, 250, 150]) {
		await new Promise((resolve) => setTimeout(resolve, wait))
		press()
	}
	await fake.settle()
	expect(dishes()).toBe(before - 1)
	await new Promise((resolve) => setTimeout(resolve, 900))
	press()
	// Nothing is left on it, so it asks.
	await expect.element(table.getByTestId("dinner-ask")).toBeVisible()
})

test("the meal's sheet says the allergy first, and It's fine leaves the sheet open on the meal", async () => {
	await page.viewport(390, 844)
	await mount({}, { world: clashing })
	await meal("Lentil and squash soup").click()
	const sheet = page.getByTestId("resolve-sheet")
	await expect.element(sheet.getByText("Mia: celery")).toBeVisible()
	await sheet.getByRole("button", { name: "It's fine" }).click()
	await expect.poll(() => sheet.getByText("Mia: celery").elements().length).toBe(0)
	await expect.element(sheet.getByRole("button", { name: "Start cooking" })).toBeVisible()
})

test("the calendar has the month's dinners, goes from month to month, and opens a day", async () => {
	await page.viewport(1440, 900)
	await mount()
	await page.getByRole("button", { name: "Calendar" }).click()
	const table = page.getByRole("table")
	const tomorrow = addDays(TODAY, 1)
	const cell = table.getByRole("button", {
		name: `${monthDay(tomorrow)}: Miso glazed salmon, suggested`,
	})
	const heading = page.getByRole("heading", { level: 2 })
	const now = heading.element().textContent
	// The last day of a month: tomorrow is in the next one.
	if (tomorrow.slice(0, 7) !== TODAY.slice(0, 7) && !cell.elements().length)
		await page.getByRole("button", { name: "The month after" }).click()
	await expect.element(cell).toBeVisible()
	await cell.click()
	const sheet = page.getByTestId("day-sheet")
	await expect.element(sheet.getByText("Miso glazed salmon")).toBeVisible()
	await sheet.getByRole("button", { name: "Add a meal" }).click()
	await expect
		.element(page.getByTestId("add-meal-sheet").getByRole("button", { name: "Day: Tomorrow" }))
		.toBeVisible()
	// One Escape for each: the day is still there under the sheet that adds to it.
	await userEvent.keyboard("{Escape}")
	await expect.poll(() => page.getByTestId("add-meal-sheet").elements().length).toBe(0)
	await expect.element(sheet).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.poll(() => page.getByRole("dialog").elements().length).toBe(0)
	await page.getByRole("button", { name: "The month before" }).click()
	await expect.poll(() => heading.element().textContent).not.toBe(now)
	// The button that opened the calendar brings the list back.
	await page.getByRole("button", { name: "Calendar" }).click()
	await expect.element(meal("Lentil and squash soup")).toBeVisible()
})

test("a filter leaves dishes out of the month, never out of a day: it says what is planned, and opens on all of it", async () => {
	await page.viewport(1024, 768)
	await mount({ view: "calendar", filter: "slot:lunch" })
	const today = page.getByRole("button", { name: `${monthDay(TODAY)}: nothing that matches` })
	await today.click()
	const day = page.getByTestId("day-sheet")
	await expect.element(day.getByText("Lentil and squash soup")).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.poll(() => day.elements().length).toBe(0)
	await expect.element(today).toHaveFocus()
})

test("tonight's planned dinner offers Start cooking, quietly, after its decisions", async () => {
	await page.viewport(390, 844)
	const { navigations, plan } = await mount((seeded) => ({ meal: seeded.slots.todayDinner }))
	const sheet = page.getByTestId("resolve-sheet")
	await expect.element(sheet.getByRole("button", { name: "Mark as cooked" })).toBeVisible()
	await sheet.getByRole("button", { name: "Start cooking" }).click()
	expect(navigations).toEqual([
		expect.stringMatching(new RegExp(`/cook\\?slot=${plan.slots.todayDinner}`)),
	])
})

for (const strict of [false, true])
	for (const reduced of [false, true])
		test(`a meal added below the fold scrolls once across a quick remount, and the next add scrolls (${strict ? "StrictMode" : "ordinary effects"}, ${reduced ? "reduced motion" : "full motion"})`, async () => {
			await page.viewport(390, 600)
			// Where the last test left the page, the row may be in view before it is brought there.
			window.scrollTo(0, 0)
			await cdp().send("Emulation.setEmulatedMedia", {
				features: [{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }],
			})
			// Only Date is frozen: scrolling, effects and cleanup timers still run in real Chromium.
			vi.useFakeTimers({ toFake: ["Date"] })
			const firstAt = Date.now()
			const nativeScroll = Element.prototype.scrollIntoView
			const scrollBehavior = new WeakMap<Element, ScrollBehavior | undefined>()
			vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (
				this: Element,
				options,
			) {
				if (typeof options === "object") scrollBehavior.set(this, options.behavior)
				nativeScroll.call(this, options)
			})
			try {
				const later = addDays(TODAY, 4)
				const { plan, reroute } = await mount(
					(plan) => ({ sheet: "add-meal", date: later, slot: "lunch", recipe: plan.recipes.lamb }),
					{
						strict,
						world: (fake, household) =>
							seedClaimedInstance(fake.db, household, { now: Date.now() }),
					},
				)
				const add = () =>
					page.getByTestId("add-meal-sheet").getByRole("button", { name: "Add to plan" }).click()
				const inView = (element: Element) => {
					const box = element.getBoundingClientRect()
					return box.top >= 0 && box.bottom <= window.innerHeight
				}
				await add()
				const added = page.getByRole("link", {
					name: /^Slow roast lamb shoulder, .*Lunch, Planned$/,
				})
				await expect.element(added).toBeInTheDocument()
				await expect.poll(() => inView(added.element())).toBe(true)
				const before = added.element().closest("[data-meal]") as HTMLElement
				expect(scrollBehavior.get(before)).toBe(reduced ? "instant" : "smooth")
				// Finish the first smooth scroll before the person deliberately scrolls away.
				await new Promise((resolve) => setTimeout(resolve, 600))
				window.scrollTo({ top: 64, behavior: "instant" })
				expect(inView(added.element())).toBe(false)
				vi.setSystemTime(firstAt + 1000)
				// To History and back: the rows are new, the change is not.
				await reroute({ tab: "history" })
				expect(before.isConnected).toBe(false)
				await reroute({ tab: undefined })
				await expect.element(added).toBeInTheDocument()
				window.scrollTo({ top: 64, behavior: "instant" })
				// Observe a whole scroll animation, not an eventual assertion that can pass early.
				const positions: number[] = []
				for (let frame = 0; frame < 45; frame++) {
					await new Promise(requestAnimationFrame)
					positions.push(window.scrollY)
				}
				expect(new Set(positions).size).toBe(1)
				expect(inView(added.element())).toBe(false)
				// A distinct later change must still bring its own row into view.
				vi.setSystemTime(firstAt + 3000)
				await reroute({
					sheet: "add-meal",
					date: addDays(TODAY, 6),
					slot: "lunch",
					recipe: plan.recipes.salmon,
				})
				await add()
				const second = page.getByRole("link", { name: /^Miso glazed salmon, .*Lunch, Planned$/ })
				await expect.element(second).toBeInTheDocument()
				await expect.poll(() => inView(second.element())).toBe(true)
				expect(scrollBehavior.get(second.element().closest("[data-meal]") as HTMLElement)).toBe(
					reduced ? "instant" : "smooth",
				)
			} finally {
				vi.restoreAllMocks()
				vi.useRealTimers()
				await cdp().send("Emulation.setEmulatedMedia", { features: [] })
			}
		})

test("filtered to today's matches alone, the list has today and asks nothing", async () => {
	await page.viewport(1440, 900)
	// Only this morning's breakfast is cooked: nothing ahead matches.
	await mount({ filter: "status:cooked" })
	await expect.element(page.getByRole("heading", { level: 2, name: /^Today/ })).toBeVisible()
	await expect.element(meal("Yoghurt and berry bowls")).toBeVisible()
	expect(page.getByText("Nothing planned", { exact: true }).elements()).toHaveLength(0)
	expect(page.getByRole("button", { name: "Ask Buna to plan ahead" }).elements()).toHaveLength(0)
})

test("a meal Buna just changed lights up, alone, on a phone and on a wide window", async () => {
	await page.viewport(390, 844)
	await mount()
	const changed = page.getByRole("link", { name: /^Miso glazed salmon, Tomorrow, Dinner/ }).first()
	const lit = () => [...document.querySelectorAll("[data-change-highlight][data-state=on]")]
	const onlyThatOneIsLit = async () => {
		await expect.poll(() => lit().length).toBe(1)
		expect(lit()[0]?.parentElement?.contains(changed.element())).toBe(true)
	}
	await expect.element(changed).toBeInTheDocument()
	expect(lit()).toHaveLength(0)
	const change = () => noteChanged([`${addDays(TODAY, 1)}:dinner`])
	change()
	await onlyThatOneIsLit()
	await page.viewport(1440, 844)
	change()
	await onlyThatOneIsLit()
})

test("typing on keeps the results under the finger until the next ones are in", async () => {
	await page.viewport(390, 844)
	await mount({ sheet: "add-meal" }, { latencyMs: 150 })
	const sheet = page.getByTestId("add-meal-sheet")
	const field = sheet.getByRole("textbox", { name: "Search your library or type a meal" })
	const adds = () =>
		sheet
			.getByRole("button", { name: /^Add / })
			.elements()
			.map((row) => row.getAttribute("aria-label"))
	const quick = (words: string) =>
		sheet.getByRole("button", { name: `Add ${words} as a quick meal` })
	await expect.element(sheet.getByText("From your library")).toBeVisible()
	const library = adds()

	// The words can be added at once, under the rows that were there.
	await field.fill("lamb")
	await expect.element(quick("lamb")).toBeVisible()
	expect(adds()).toEqual([...library, "Add lamb as a quick meal"])
	await expect.poll(adds).toEqual(["Add Slow roast lamb shoulder", "Add lamb as a quick meal"])

	await field.fill("zzz")
	await expect.element(quick("zzz")).toBeVisible()
	expect(adds()).toEqual(["Add Slow roast lamb shoulder", "Add zzz as a quick meal"])
	await expect.poll(adds).toEqual(["Add zzz as a quick meal"])
	await expect.element(sheet.getByText("No matches")).toBeVisible()

	await field.fill("lamb")
	await expect.poll(adds).toEqual(["Add Slow roast lamb shoulder", "Add lamb as a quick meal"])
	await field.fill("")
	await expect.poll(adds).toEqual(["Add Slow roast lamb shoulder"])
	await expect.poll(adds).toEqual(library)
})

test("a sheet closed while it adds leaves the next one alone, and still lights its meal", async () => {
	await page.viewport(390, 844)
	const { fake, reroute } = await mount({ sheet: "add-meal" })
	const sheet = page.getByTestId("add-meal-sheet")
	await sheet.getByRole("textbox").fill("Leftovers")
	const release = fake.hold()
	await sheet.getByRole("button", { name: "Add Leftovers as a quick meal" }).click()
	await expect.element(sheet.getByRole("status", { name: /^Adding Leftovers/ })).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.poll(() => sheet.elements().length).toBe(0)
	await reroute({ sheet: "add-meal", date: addDays(TODAY, 5) })
	await sheet.getByRole("textbox").fill("Pizza")
	release()
	await expect.element(page.getByText("Leftovers").first()).toBeInTheDocument()
	await new Promise((resolve) => setTimeout(resolve, 500))
	await expect.element(sheet.getByRole("textbox")).toHaveValue("Pizza")
})

for (const [door, over] of [
	["Swap this meal", "swap-drawer"],
	["Move to another day", "move-sheet"],
] as const)
	test(`Back from "${door}" leads to the meal's sheet alone`, async () => {
		await page.viewport(390, 844)
		const { plan, reroute } = await mount((seeded) => ({ meal: seeded.slots.tomorrowDinner }))
		await page.getByTestId("resolve-sheet").getByRole("button", { name: door }).click()
		await expect.element(page.getByTestId(over)).toBeVisible()
		await expect.poll(() => page.getByTestId("resolve-sheet").elements().length).toBe(0)
		// Back: the address holds the meal again.
		await reroute({ meal: plan.slots.tomorrowDinner })
		await expect.element(page.getByTestId("resolve-sheet")).toBeVisible()
		await expect.poll(() => page.getByTestId(over).elements().length).toBe(0)
		// And it is gone for good, not waiting for the meal's sheet to close.
		await userEvent.keyboard("{Escape}")
		await expect.poll(() => page.getByRole("dialog").elements().length).toBe(0)
	})
