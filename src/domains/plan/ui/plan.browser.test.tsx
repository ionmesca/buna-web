// The Plan in real Chromium on the fake backend, driven through the runner the way the app drives
// it: every menu and sheet opens from the control a person clicks, and a failed widening of the
// window keeps the rows on screen, says so, and Retry carries on to week three.
import "@/design-system/styles/app.css"
import { useState } from "react"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import {
	type Ack,
	ActionsProvider,
	createRegistry,
	createRunner,
	type Runner,
	undoRun,
} from "@/actions"
import { BackendProvider, type BackendRuntime } from "@/backend"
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
import { createToastManager, showToast, Toaster } from "@/design-system/components/Toast"
import { seedHousehold } from "../../../../fixtures/household"
import { pickerRecipeFakes, seedPlan } from "../../../../fixtures/household/plan"
import { addDays, dayOf } from "../days"
import { PlanScreen, planActions } from "../index"
import type { PlanSearch, PlanSearchPatch } from "../search"

const TODAY = dayOf(Date.now())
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
const upcoming = fakeHandlers[UPCOMING] as (ctx: FakeContext, args: { to: string }) => unknown

async function mount(search: PlanSearch = {}) {
	const fake = createFakeBackend({
		handlers: {
			...pickerRecipeFakes,
			...fakeHandlers,
			[UPCOMING]: (ctx: FakeContext, args: { from: string; to: string }) => {
				if (widening.fails && args.to > addDays(TODAY, 7)) throw new Error("Network went away")
				return upcoming(ctx, args)
			},
		},
	})
	seedPlan(fake.db, seedHousehold(fake.db), TODAY)
	let runner: Runner
	const toasts = createToastManager()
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
		return (
			<PlanScreen
				search={current}
				onSearch={onSearch}
				navigate={(to) => navigations.push(to)}
				askAgent={() => navigations.push("ask")}
			/>
		)
	}
	await render(
		<BackendProvider runtime={runtimeFor(fake)}>
			<ScreenContextProvider store={createScreenContext()}>
				<ActionsProvider runner={runner}>
					<Toaster toastManager={toasts}>
						<Screen />
					</Toaster>
				</ActionsProvider>
			</ScreenContextProvider>
		</BackendProvider>,
	)
	return { fake, navigations }
}

const meal = (title: string) => page.getByRole("button", { name: `Meal options, ${title}` }).first()

afterEach(() => {
	widening.fails = false
})

test("a failed widening keeps the rows, says so, and Retry carries on to week three", async () => {
	await page.viewport(390, 844)
	widening.fails = true
	await mount()
	await expect.element(meal("Lentil and squash soup")).toBeVisible()
	// The first week fits the phone, so its end is already in view: the window widens by itself.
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

test("the filters open from the funnel and narrow the rows to what is chosen", async () => {
	await page.viewport(1440, 900)
	await mount()
	await expect.element(meal("Lentil and squash soup")).toBeVisible()
	await page.getByRole("button", { name: "Filters" }).click()
	await page.getByRole("menuitemcheckbox", { name: "Breakfast" }).click()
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
})

test("in the grid, Left and Right move to the same place in the day beside", async () => {
	await page.viewport(1440, 900)
	await mount({ view: "grid" })
	const soup = page.getByRole("button", { name: /^Meal options, Lentil and squash soup/ })
	await expect.element(soup).toBeVisible()
	;(soup.element() as HTMLElement).focus()
	await userEvent.keyboard("{ArrowRight}")
	const day = () => document.activeElement?.closest("section")?.querySelector("h2, h3")?.textContent
	expect(day()).toMatch(/^Tomorrow/)
	await userEvent.keyboard("{ArrowLeft}")
	expect(day()).toMatch(/^Today/)
})
