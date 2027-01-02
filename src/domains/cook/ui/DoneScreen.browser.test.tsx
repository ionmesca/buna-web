// Done in a real browser on the fake household: one tap on an answer writes one cook with it and leaves,
// a note goes along or by itself, ✕ and Esc still write the cook and a note already typed, a double tap
// writes once, and a failed save says so and tries again under the same operation, so the cook is counted
// once whatever happened to the first try. A planned dish, cooked by Cook's own finish, is not cooked again.
import "@/design-system/styles/app.css"
import { StrictMode } from "react"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { fakeDomainError, fakeHandlers } from "@/backend/fake"
import { type CookTestApp, cookTestApp } from "../../../../fixtures/household/cook-app"
import { DoneScreen, type DoneScreenProps } from "./DoneScreen"
import { noteCooked } from "./sitting"

beforeEach(async () => {
	localStorage.clear()
	sessionStorage.clear()
	await page.viewport(390, 844)
})

async function mount(pick: (app: CookTestApp) => Omit<DoneScreenProps, "onLeave">) {
	const app = cookTestApp()
	const onLeave = vi.fn<() => void>()
	const { unmount } = await render(
		<app.Providers>
			<DoneScreen {...pick(app)} onLeave={onLeave} />
		</app.Providers>,
	)
	await expect.element(page.getByRole("heading", { name: "Enjoy your meal" })).toBeVisible()
	return { app, onLeave, unmount }
}

const manualLogs = (app: CookTestApp, recipeId: string) =>
	app.fake.db.all("cookLogs").filter((l) => l.recipeId === recipeId && l.eventType === "manual")

const answer = (name: "Loved it" | "Not again") => page.getByRole("button", { name })
const note = () => page.getByRole("textbox", { name: "Add a note for next time" })

test("while the recipe loads, a skeleton holds the picture, the words and the two answers", async () => {
	const app = cookTestApp({ latencyMs: 900 })
	await render(
		<app.Providers>
			<DoneScreen recipeId={app.cook.recipes.pancakes} onLeave={vi.fn()} />
		</app.Providers>,
	)
	await expect.poll(() => document.querySelectorAll("[data-skeleton]").length).toBeGreaterThan(4)
	expect(document.querySelector("[aria-busy='true']")).not.toBeNull()
	await expect.element(page.getByRole("heading", { name: "Enjoy your meal" })).toBeVisible()
	expect(document.querySelectorAll("[data-skeleton]")).toHaveLength(0)
})

describe("saying how it was", () => {
	test("one tap writes one cook with the answer, then leaves", async () => {
		const { app, onLeave } = await mount((app) => ({ recipeId: app.cook.recipes.ragu }))
		await userEvent.dblClick(answer("Loved it"))
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalled())
		expect(manualLogs(app, app.cook.recipes.ragu)).toMatchObject([
			{ metadata: { sentiment: "up" } },
		])
		expect(app.fake.db.get(app.cook.recipes.ragu)?.timesMade).toBe(31)
	})

	test("a note goes along with the answer, trimmed, and what was written last time is there to read", async () => {
		const { app, onLeave } = await mount((app) => {
			app.fake.db.patch(app.cook.recipes.pancakes, { slug: "banana-pancakes" })
			return { recipeId: "banana-pancakes" }
		})
		// The line that is tapped is the field, and stays where it was: an iPhone's keyboard comes for no other.
		const line = note().element()
		// Once the page has come in: until then the line is still on its way up.
		const done = page.getByRole("region", { name: "Done" }).element()
		await expect.poll(() => done.getAnimations({ subtree: true }).length).toBe(0)
		const { top } = line.getBoundingClientRect()
		await userEvent.click(line)
		await expect.element(page.getByText(/Kids asked for extra blueberries/)).toBeVisible()
		expect(document.activeElement).toBe(line)
		expect(line.getBoundingClientRect().top).toBe(top)
		await userEvent.fill(line, "  More basil  ")
		await userEvent.click(answer("Not again"))
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1))
		const logs = manualLogs(app, app.cook.recipes.pancakes)
		expect(logs).toHaveLength(2)
		expect(logs).toContainEqual(
			expect.objectContaining({ note: "More basil", metadata: { sentiment: "down" } }),
		)
	})

	test("a note by itself is saved without an answer; an empty one has nothing to save", async () => {
		const { app, onLeave } = await mount((app) => ({ recipeId: app.cook.recipes.limeWater }))
		await userEvent.click(note())
		const save = page.getByRole("button", { name: "Save the note" })
		await expect.element(save).not.toBeInTheDocument()
		await userEvent.fill(note(), "Less sugar")
		await userEvent.click(save)
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1))
		const [log] = manualLogs(app, app.cook.recipes.limeWater)
		expect(log?.note).toBe("Less sugar")
		expect(log?.metadata).toBeUndefined()
	})
})

test("the phone turned while typing, the note comes over the keyboard again; the page is as it was after", async () => {
	await mount((app) => ({ recipeId: app.cook.recipes.ragu }))
	await userEvent.fill(note(), "Less salt")
	const view = window.visualViewport as VisualViewport
	const keyboard = (shown: number | undefined) => {
		if (shown === undefined) Reflect.deleteProperty(view, "height")
		else Object.defineProperty(view, "height", { configurable: true, value: shown })
		view.dispatchEvent(new Event("resize"))
	}
	const done = page.getByRole("region", { name: "Done" }).element()
	try {
		await page.viewport(844, 390)
		keyboard(170)
		await expect.poll(() => note().element().getBoundingClientRect().bottom).toBeLessThan(170)
		expect(note().element().getBoundingClientRect().top).toBeGreaterThan(0)
		// Turned back, Safari puts the keyboard away for a moment.
		await page.viewport(390, 700)
		keyboard(undefined)
		await expect.poll(() => done.style.paddingBottom).toBe("")
		keyboard(330)
		await expect.poll(() => note().element().getBoundingClientRect().bottom).toBeLessThan(330)
		expect(note().element().getBoundingClientRect().top).toBeGreaterThan(0)
	} finally {
		keyboard(undefined)
	}
	await expect.poll(() => done.style.paddingBottom).toBe("")
	expect(done.scrollTop).toBeLessThanOrEqual(done.scrollHeight - done.clientHeight)
})

describe("leaving without an answer", () => {
	test("✕ and Esc write the cook with no answer and no note", async () => {
		const { app, onLeave } = await mount((app) => ({ recipeId: app.cook.recipes.limeWater }))
		await userEvent.keyboard("{Escape}")
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1))
		const [log] = manualLogs(app, app.cook.recipes.limeWater)
		expect(log?.note).toBeUndefined()
		expect(log?.metadata).toBeUndefined()
	})

	test("a note already typed is not lost on the way out", async () => {
		const { app, onLeave } = await mount((app) => ({ recipeId: app.cook.recipes.rice }))
		await userEvent.fill(note(), "Rinse it twice")
		await userEvent.click(page.getByRole("button", { name: "Close" }))
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1))
		expect(manualLogs(app, app.cook.recipes.rice)).toMatchObject([{ note: "Rinse it twice" }])
	})

	test("the browser's Back writes the cook and a note already typed; after an answer, nothing more", async () => {
		const { app, onLeave, unmount } = await mount((app) => ({ recipeId: app.cook.recipes.rice }))
		await userEvent.fill(note(), "Rinse it twice")
		await unmount()
		app.clock.advance(1)
		await expect
			.poll(() => manualLogs(app, app.cook.recipes.rice))
			.toMatchObject([{ note: "Rinse it twice" }])
		expect(onLeave).not.toHaveBeenCalled()

		const again = await mount((app) => ({ recipeId: app.cook.recipes.ragu }))
		await userEvent.click(answer("Loved it"))
		await vi.waitFor(() => expect(again.onLeave).toHaveBeenCalled())
		await again.unmount()
		again.app.clock.advance(1)
		await new Promise((resolve) => setTimeout(resolve, 50))
		expect(manualLogs(again.app, again.app.cook.recipes.ragu)).toHaveLength(1)
	})

	test("the browser's Forward, back to a finish that is over, leaves again and writes nothing", async () => {
		const { app, unmount } = await mount((app) => ({ recipeId: app.cook.recipes.rice }))
		await unmount()
		app.clock.advance(1)
		await expect.poll(() => manualLogs(app, app.cook.recipes.rice)).toHaveLength(1)
		const onLeave = vi.fn<() => void>()
		const back = await render(
			<app.Providers>
				<DoneScreen recipeId={app.cook.recipes.rice} onLeave={onLeave} />
			</app.Providers>,
		)
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalled())
		await back.unmount()
		app.clock.advance(1)
		await new Promise((resolve) => setTimeout(resolve, 50))
		expect(manualLogs(app, app.cook.recipes.rice)).toHaveLength(1)
	})

	test("the development build's second look at every effect neither writes nor leaves", async () => {
		const app = cookTestApp()
		const onLeave = vi.fn<() => void>()
		const { unmount } = await render(
			<StrictMode>
				<app.Providers>
					<DoneScreen recipeId={app.cook.recipes.rice} onLeave={onLeave} />
				</app.Providers>
			</StrictMode>,
		)
		await expect.element(page.getByRole("heading", { name: "Enjoy your meal" })).toBeVisible()
		app.clock.advance(1)
		await new Promise((resolve) => setTimeout(resolve, 50))
		expect(manualLogs(app, app.cook.recipes.rice)).toHaveLength(0)
		expect(onLeave).not.toHaveBeenCalled()
		await unmount()
		app.clock.advance(1)
		await expect.poll(() => manualLogs(app, app.cook.recipes.rice)).toHaveLength(1)
	})

	test("a planned dish that Cook has cooked is left as it is", async () => {
		const { app, onLeave } = await mount((app) => {
			const meal = { slotId: app.cook.slots.tonight, dishId: app.cook.dishes.pancakes }
			noteCooked(app.cook.recipes.pancakes, meal)
			app.fake.db.patch(app.cook.recipes.pancakes, { timesMade: 12 })
			return { recipeId: app.cook.recipes.pancakes, meal }
		})
		await userEvent.click(page.getByRole("button", { name: "Close" }))
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1))
		expect(app.fake.db.get(app.cook.recipes.pancakes)?.timesMade).toBe(12)
	})

	test("when nothing can be saved, ✕ says so once and then lets go", async () => {
		const refuse = () => {
			throw fakeDomainError("server_busy", "Try again.")
		}
		const app = cookTestApp({ handlers: { "cookLogs:createManualLog": refuse } })
		const onLeave = vi.fn<() => void>()
		await render(
			<app.Providers>
				<DoneScreen recipeId={app.cook.recipes.rice} onLeave={onLeave} />
			</app.Providers>,
		)
		await userEvent.click(page.getByRole("button", { name: "Close" }))
		await expect.element(page.getByText("Couldn't save that. Try again.")).toBeVisible()
		expect(app.acks.filter((ack) => ack.kind === "failure")).toEqual([])
		expect(onLeave).not.toHaveBeenCalled()
		await userEvent.click(page.getByRole("button", { name: "Close" }))
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1))
	})
})

test("a failed save says so; the same tap tries again under the same operation, and the cook counts once", async () => {
	let calls = 0
	const app = cookTestApp({
		handlers: {
			// The first try is written but its answer is lost; the runner's own retry is refused.
			"cookLogs:createManualLog": (ctx, args) => {
				calls += 1
				if (calls === 2) throw fakeDomainError("server_busy", "Try again.")
				return fakeHandlers["cookLogs:createManualLog"]?.(ctx, args)
			},
		},
	})
	app.fake.dropNextAnswer("cookLogs:createManualLog")
	const onLeave = vi.fn<() => void>()
	const recipeId = app.cook.recipes.curry
	await render(
		<app.Providers>
			<DoneScreen recipeId={recipeId} onLeave={onLeave} />
		</app.Providers>,
	)
	await userEvent.click(answer("Not again"))
	await expect.element(page.getByText("Couldn't save that. Try again.")).toBeVisible()
	expect(calls).toBe(2)
	expect(onLeave).not.toHaveBeenCalled()
	await userEvent.click(answer("Not again"))
	await vi.waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1))
	expect(calls).toBe(3)
	expect(manualLogs(app, recipeId)).toMatchObject([{ metadata: { sentiment: "down" } }])
	expect(app.fake.db.get(recipeId)?.timesMade).toBe(3)
})

describe("unavailable recipes", () => {
	test.each([
		["missing", "id"],
		["missing", "slug"],
		["archived", "id"],
		["archived", "slug"],
		["inaccessible", "id"],
		["inaccessible", "slug"],
	] as const)("%s %s shows the not-found state and can leave", async (state, address) => {
		const app = cookTestApp(
			state === "inaccessible"
				? {
						handlers: {
							"recipes:getById": () => null,
							"recipes:getBySlug": () => null,
						},
					}
				: {},
		)
		const id = app.cook.recipes.pancakes
		app.fake.db.patch(id, {
			slug: "banana-pancakes",
			...(state === "archived" ? { deletedAt: app.clock.now() } : {}),
		})
		const recipeId =
			state === "missing"
				? address === "id"
					? "recipes_99999"
					: "missing-recipe"
				: address === "id"
					? id
					: "banana-pancakes"
		const onLeave = vi.fn<() => void>()
		await render(
			<app.Providers>
				<DoneScreen recipeId={recipeId} onLeave={onLeave} />
			</app.Providers>,
		)
		await expect.element(page.getByText("This recipe isn't here")).toBeVisible()
		expect(document.querySelector("[aria-busy='true']")).toBeNull()
		await userEvent.click(page.getByRole("button", { name: "Go back" }))
		expect(onLeave).toHaveBeenCalled()
	})
})
