// The Plan's review shots (S3): every state the plan section names, from the household's seeded Plan
// (fixtures/household/plan.ts on the fake lane, e2e/seed/plan.ts on the seeded lane).
//
// Order matters on the seeded lane, where writes persist between shots. The three empty states come
// first: they remove meals through the action layer and keep the run ids, and the list shot after
// them undoes those runs, so every later shot sees the whole Plan again. The after-add shot is last
// and removes its own previous add, so a run leaves one extra lunch tomorrow and nothing else. On the
// fake lane every page load starts from the fixture, so the same steps simply repeat.
import { expect, type Page, test } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"

const DAY = 86_400_000
const day = (offset: number) => new Date(Date.now() + offset * DAY).toLocaleDateString("en-CA")
const UNDO_KEY = "plan-shots:undo"

/** One test takes every Plan frame (86 images, about four minutes on the seeded lane), so the first
 *  setup gives it room; the runner's default 30 s fits a few shots (see S4's shots-timeout note). */
const room = () => test.setTimeout(600_000)

type Hook = {
	actions: {
		run(name: string, input: unknown): Promise<{ ok: boolean; code?: string; runId?: string }>
	}
}

async function planReady(page: Page) {
	await expect(page.getByRole("tab", { name: /Upcoming/ })).toBeVisible()
	await expect(page.locator("[aria-busy=true]")).toHaveCount(0)
}

/** Waits out the acknowledgement toasts our own setup raised, so they stay out of the frame. */
async function toastsGone(page: Page) {
	await expect(toasts(page)).toHaveCount(0, { timeout: 12_000 })
}

/** The shared toasts (list items in their region), not the sheets. */
const toasts = (page: Page) => page.locator("[data-slot=toast-region]").getByRole("listitem")

/** The meals listed under these section headings, by slot (a row's key is `slotId#dishId`). */
function slotsIn(page: Page, sections: string[]) {
	return page.evaluate((ids) => {
		const keys = ids.flatMap((id) =>
			Array.from(
				document.querySelectorAll(`section[aria-labelledby="${id}"] [data-meal]`),
				(row) => row.getAttribute("data-meal")?.split("#")[0] ?? "",
			),
		)
		return [...new Set(keys.filter(Boolean))]
	}, sections)
}

/** Removes every meal under these headings (the window may widen and bring more), keeping the run
 *  ids so a later shot can undo them. */
async function removeMeals(page: Page, sections: string[]) {
	await planReady(page)
	let removed = 0
	for (let quiet = 0, round = 0; quiet < 2; round++) {
		if (round > 12) throw new Error(`meals under ${sections.join(", ")} would not go`)
		const slots = await slotsIn(page, sections)
		if (slots.length === 0) {
			quiet += 1
			await page.waitForTimeout(600)
			continue
		}
		quiet = 0
		for (const slotId of slots) {
			// A cooked meal can't be removed: it goes back to planned first (also undone later).
			const runIds = await page.evaluate(async (id) => {
				const hook = (window as unknown as { __buna: Hook }).__buna
				const ids: string[] = []
				let result = await hook.actions.run("remove_slot", { slotId: id })
				if (!result.ok && result.code === "cooked_protected") {
					const uncooked = await hook.actions.run("set_slot_status", {
						slotIds: [id],
						action: "uncook",
					})
					if (uncooked.runId) ids.push(uncooked.runId)
					result = await hook.actions.run("remove_slot", { slotId: id })
				}
				if (result.runId) ids.push(result.runId)
				return ids
			}, slotId)
			await page.evaluate(
				([key, ids]) => {
					const runs = JSON.parse(sessionStorage.getItem(key) ?? "[]") as string[]
					sessionStorage.setItem(key, JSON.stringify([...runs, ...ids]))
				},
				[UNDO_KEY, runIds] as const,
			)
			removed += 1
		}
	}
	if (removed) await toastsGone(page)
}

/** Undoes the empty states' removals, newest first (no-op once done, and on the fake lane). */
async function restoreMeals(page: Page) {
	await planReady(page)
	const undone = await page.evaluate(async (key) => {
		const hook = (window as unknown as { __buna: Hook }).__buna
		const runs = JSON.parse(sessionStorage.getItem(key) ?? "[]") as string[]
		sessionStorage.removeItem(key)
		for (const runId of runs.reverse()) await hook.actions.run("undo_run", { runId })
		return runs.length
	}, UNDO_KEY)
	if (undone) await toastsGone(page)
}

const openMeal = (title: string) => async (page: Page) => {
	await planReady(page)
	await page
		.getByRole("button", { name: `Meal options, ${title}`, exact: true })
		.first()
		.click()
	await expect(page.getByTestId("resolve-sheet")).toBeVisible()
}

const openMenu = (title: string) => async (page: Page) => {
	await planReady(page)
	await page
		.getByRole("button", { name: `More for ${title}` })
		.first()
		.click()
	await expect(page.getByRole("menu")).toBeVisible()
}

const addMealSheet = (query?: string) => async (page: Page) => {
	const sheet = page.getByTestId("add-meal-sheet")
	await expect(sheet).toBeVisible()
	if (query) await sheet.getByRole("textbox").fill(query)
	await page.waitForTimeout(400)
}

/** Adds a lunch tomorrow from the deep-linked sheet: the toast, and the row lit where it went. */
async function addTomorrowsLunch(page: Page) {
	const sheet = page.getByTestId("add-meal-sheet")
	await expect(sheet).toBeVisible()
	await expect(page.locator("[data-meal]").first()).toBeAttached()
	// The seeded lane keeps the previous frame's add: take it away first, quietly.
	const previous = await page
		.locator("[data-meal]")
		.filter({ hasText: "Beef ragu with pappardelle" })
		.evaluateAll((rows) => rows.map((row) => row.getAttribute("data-meal")?.split("#")[0] ?? ""))
	for (const slotId of previous.filter(Boolean))
		await page.evaluate(
			(id) =>
				(window as unknown as { __buna: Hook }).__buna.actions.run("remove_slot", { slotId: id }),
			slotId,
		)
	if (previous.length) await toastsGone(page)
	await sheet.getByRole("button", { name: "Add Beef ragu with pappardelle" }).click()
	await expect(toasts(page).filter({ hasText: "Added to Tomorrow · Lunch" })).toBeVisible()
	await page.waitForTimeout(300)
}

export const shots: Shot[] = [
	// Empty states first (see the header).
	{
		name: "plan-empty-nothing-ahead",
		path: "/plan",
		setup: async (page) => {
			room()
			await removeMeals(page, ["plan-upcoming"])
		},
	},
	{
		name: "plan-empty-loose-ends",
		path: "/plan",
		setup: (page) => removeMeals(page, ["plan-upcoming", "plan-today"]),
	},
	{
		name: "plan-empty",
		path: "/plan",
		setup: (page) => removeMeals(page, ["plan-upcoming", "plan-today", "plan-loose-ends"]),
	},
	{ name: "plan-list", path: "/plan", setup: restoreMeals },
	{ name: "plan-grid", path: "/plan?view=grid", only: "desktop", setup: planReady },
	{ name: "plan-history", path: "/plan?tab=history", setup: planReady },
	{
		name: "plan-filtered-empty",
		path: "/plan?filter=slot:breakfast,status:skipped",
		setup: planReady,
	},
	{
		name: "plan-filters",
		path: "/plan",
		only: "desktop",
		setup: async (page) => {
			await planReady(page)
			await page.getByRole("button", { name: "Filters" }).click()
			await expect(page.getByRole("menu")).toBeVisible()
		},
	},
	// The meal menu (desktop ⋯ and right-click) for each status.
	{
		name: "plan-menu-suggested",
		path: "/plan",
		only: "desktop",
		setup: openMenu("Miso glazed salmon"),
	},
	{
		name: "plan-menu-planned",
		path: "/plan",
		only: "desktop",
		setup: openMenu("Lentil and squash soup"),
	},
	{
		name: "plan-menu-cooked",
		path: "/plan",
		only: "desktop",
		setup: openMenu("Yoghurt and berry bowls"),
	},
	{
		name: "plan-menu-skipped",
		path: "/plan",
		only: "desktop",
		setup: openMenu("Charred broccoli grain bowl"),
	},
	// The meal's sheet (the circle, both frames) for each status, and a past meal nobody marked.
	{ name: "plan-sheet-suggested", path: "/plan", setup: openMeal("Miso glazed salmon") },
	{ name: "plan-sheet-planned-tonight", path: "/plan", setup: openMeal("Lentil and squash soup") },
	{ name: "plan-sheet-planned-dish", path: "/plan", setup: openMeal("Fish tacos") },
	{ name: "plan-sheet-cooked", path: "/plan", setup: openMeal("Yoghurt and berry bowls") },
	{ name: "plan-sheet-skipped", path: "/plan", setup: openMeal("Charred broccoli grain bowl") },
	{
		name: "plan-sheet-past",
		path: "/plan?tab=history",
		setup: openMeal("Roast chicken and potatoes"),
	},
	{
		name: "plan-swap",
		path: "/plan",
		setup: async (page) => {
			await openMeal("Miso glazed salmon")(page)
			await page.getByRole("button", { name: "Swap this meal" }).click()
			await expect(page.getByTestId("swap-drawer")).toBeVisible()
			await page.waitForTimeout(300)
		},
	},
	{ name: "plan-add-meal", path: "/plan?sheet=add-meal", setup: addMealSheet() },
	{
		name: "plan-add-meal-day",
		path: `/plan?sheet=add-meal&date=${day(5)}&slot=lunch`,
		setup: addMealSheet(),
	},
	{ name: "plan-add-meal-search", path: "/plan?sheet=add-meal", setup: addMealSheet("ragu") },
	{
		name: "plan-add-meal-quick",
		path: "/plan?sheet=add-meal",
		setup: addMealSheet("Cheese toasties"),
	},
	// Last (see the header).
	{
		name: "plan-after-add",
		path: `/plan?sheet=add-meal&date=${day(1)}&slot=lunch`,
		setup: addTomorrowsLunch,
	},
]
