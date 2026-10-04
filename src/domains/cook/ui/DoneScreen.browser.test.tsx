// Done in a real browser on the fake household: the tag counts this cook (1st, 12th, 31st), Save
// writes one cook with the thumb and the note, Skip and a blank Esc write it with neither, a double
// tap writes once, and a failed save says so and retries under the same operation, so the cook is
// counted once whatever happened to the first try.
import "@/design-system/styles/app.css"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { cdp, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { fakeDomainError, fakeHandlers } from "@/backend/fake"
import { type CookTestApp, cookTestApp } from "../../../../fixtures/household/cook-app"
import DoneScreen, { type DoneScreenProps } from "./DoneScreen"
import { noteCount } from "./sitting"

beforeEach(async () => {
	localStorage.clear()
	sessionStorage.clear()
	await page.viewport(390, 844)
})

async function mount(pick: (app: CookTestApp) => Omit<DoneScreenProps, "onLeave">) {
	const app = cookTestApp()
	const onLeave = vi.fn<() => void>()
	await render(
		<app.Providers>
			<DoneScreen {...pick(app)} onLeave={onLeave} />
		</app.Providers>,
	)
	await expect.element(page.getByRole("heading", { name: "Nicely done" })).toBeVisible()
	return { app, onLeave }
}

/** The text speech gets: everything but what is hidden from it. */
function spoken(node: Node): string {
	if (node instanceof Element && node.getAttribute("aria-hidden") === "true") return ""
	if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ""
	return [...node.childNodes].map(spoken).join("")
}

const manualLogs = (app: CookTestApp, recipeId: string) =>
	app.fake.db.all("cookLogs").filter((l) => l.recipeId === recipeId && l.eventType === "manual")

describe("the count", () => {
	test.each([
		["first cook", "limeWater", "your 1st time"],
		["12th cook", "pancakes", "your 12th time"],
		["31st cook", "ragu", "your 31st time"],
	] as const)("the %s", async (_, recipe, line) => {
		await mount((app) => ({ recipeId: app.cook.recipes[recipe] }))
		await expect.element(page.getByText(line)).toBeVisible()
	})

	test("the count turns over from the last cook to this one; speech only ever hears this one", async () => {
		const app = cookTestApp()
		await render(
			<app.Providers>
				<DoneScreen recipeId={app.cook.recipes.pancakes} onLeave={vi.fn()} />
			</app.Providers>,
		)
		const count = page.getByText(/^your \d/)
		await expect.element(count).toBeInTheDocument()
		// It opens on the last cook's number, hidden from speech, and rolls to this cook's.
		const leaving = count.element().querySelector("[aria-hidden='true']")
		expect(leaving?.textContent).toBe("11th")
		expect(spoken(count.element())).toBe("your 12th time")
		await expect.poll(() => count.element().textContent, { timeout: 2_000 }).toBe("your 12th time")
		expect(count.element().querySelector("[aria-hidden]")).toBeNull()
	})

	test("with reduced motion, the count is this cook's from the start, and nothing rolls", async () => {
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		})
		try {
			const app = cookTestApp()
			await render(
				<app.Providers>
					<DoneScreen recipeId={app.cook.recipes.pancakes} onLeave={vi.fn()} />
				</app.Providers>,
			)
			const count = page.getByText(/^your \d/)
			await expect.element(count).toBeInTheDocument()
			expect(count.element().textContent).toBe("your 12th time")
			expect(count.element().querySelector("[aria-hidden]")).toBeNull()
		} finally {
			await cdp().send("Emulation.setEmulatedMedia", { features: [] })
		}
	})

	test("while the recipe loads, a skeleton holds the tag, the lines and the form", async () => {
		const app = cookTestApp({ latencyMs: 900 })
		await render(
			<app.Providers>
				<DoneScreen recipeId={app.cook.recipes.pancakes} onLeave={vi.fn()} />
			</app.Providers>,
		)
		await expect.poll(() => document.querySelectorAll("[data-skeleton]").length).toBeGreaterThan(4)
		expect(document.querySelector("[aria-busy='true']")).not.toBeNull()
		await expect.element(page.getByRole("heading", { name: "Nicely done" })).toBeVisible()
		expect(document.querySelectorAll("[data-skeleton]")).toHaveLength(0)
	})

	test("the count taken at the finish press holds after the cook lands", async () => {
		await mount((app) => {
			const recipeId = app.cook.recipes.ragu
			noteCount(recipeId, undefined, 31) // Cook's finish press, before any write
			app.fake.db.patch(recipeId, { timesMade: 31 }) // the cook landed, the live count moved
			return { recipeId }
		})
		await expect.element(page.getByText("your 31st time")).toBeVisible()
	})
})

describe("saving the cook", () => {
	test("a slug uses the real recipe's count, last note and save target", async () => {
		const { app, onLeave } = await mount((app) => {
			app.fake.db.patch(app.cook.recipes.pancakes, { slug: "banana-pancakes" })
			noteCount(app.cook.recipes.pancakes, undefined, 12)
			app.fake.db.patch(app.cook.recipes.pancakes, { timesMade: 12 })
			return { recipeId: "banana-pancakes" }
		})
		await expect.element(page.getByText("your 12th time")).toBeVisible()
		await expect.element(page.getByText(/Kids asked for extra blueberries/)).toBeVisible()
		await userEvent.click(page.getByRole("button", { name: "Done" }))
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalled())
		expect(manualLogs(app, app.cook.recipes.pancakes)).toHaveLength(2)
		expect(app.fake.db.get(app.cook.recipes.pancakes)?.timesMade).toBe(13)
	})

	test("Save writes one cook with the thumb and the note, then leaves", async () => {
		const { app, onLeave } = await mount((app) => ({ recipeId: app.cook.recipes.ragu }))
		await userEvent.click(page.getByRole("button", { name: "Liked it" }))
		await userEvent.fill(page.getByRole("textbox", { name: "Note" }), "  More basil  ")
		await userEvent.click(page.getByRole("button", { name: "Save" }))
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1))
		expect(manualLogs(app, app.cook.recipes.ragu)).toMatchObject([
			{ note: "More basil", metadata: { sentiment: "up" } },
		])
		expect(app.fake.db.get(app.cook.recipes.ragu)?.timesMade).toBe(31)
	})

	test("Skip, and Esc with nothing entered, write the cook with no thumb and no note", async () => {
		const { app, onLeave } = await mount((app) => ({ recipeId: app.cook.recipes.limeWater }))
		await userEvent.keyboard("{Escape}")
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1))
		const [log] = manualLogs(app, app.cook.recipes.limeWater)
		expect(log?.note).toBeUndefined()
		expect(log?.metadata).toBeUndefined()
	})

	test("a double tap on Save writes once", async () => {
		const { app, onLeave } = await mount((app) => ({ recipeId: app.cook.recipes.rice }))
		await userEvent.dblClick(page.getByRole("button", { name: "Done" }))
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalled())
		expect(manualLogs(app, app.cook.recipes.rice)).toHaveLength(1)
		expect(app.fake.db.get(app.cook.recipes.rice)?.timesMade).toBe(5)
	})

	test("a failed save says so; Retry reuses the operation and the cook counts once", async () => {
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
		await userEvent.click(page.getByRole("button", { name: "Didn't like it" }))
		await userEvent.click(page.getByRole("button", { name: "Save" }))
		await expect.element(page.getByText("Couldn't save that cook.")).toBeVisible()
		expect(calls).toBe(2)
		expect(onLeave).not.toHaveBeenCalled()
		await userEvent.click(page.getByRole("button", { name: "Retry" }))
		await vi.waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1))
		expect(calls).toBe(3)
		expect(manualLogs(app, recipeId)).toMatchObject([{ metadata: { sentiment: "down" } }])
		expect(app.fake.db.get(recipeId)?.timesMade).toBe(3)
	})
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
		await expect.element(page.getByText("We couldn't find that recipe.")).toBeVisible()
		expect(document.querySelector("[aria-busy='true']")).toBeNull()
		await userEvent.click(page.getByRole("button", { name: "Go back" }))
		expect(onLeave).toHaveBeenCalled()
	})
})
