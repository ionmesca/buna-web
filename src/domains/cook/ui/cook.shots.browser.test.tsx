// Cook and Done at phone and desktop sizes, light and dark, on the fake household (review shots
// until the seeded e2e lane can sign in; e2e/shots/cook.shots.ts takes over then). Runs only when
// asked, into the git-ignored shots/cook/ at the repo root:
//   VITE_COOK_SHOTS=1 bunx vitest run --project browser src/domains/cook/ui/cook.shots
import "@/design-system/styles/app.css"
import type { ReactElement } from "react"
import { afterEach, describe, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { fakeDomainError } from "@/backend/fake"
import { type CookTestApp, cookTestApp } from "../../../../fixtures/household/cook-app"
import { CookScreen } from "./CookScreen"
import { DoneScreen } from "./DoneScreen"

const OUT = import.meta.env.VITE_COOK_SHOTS ? "../../../../shots/cook" : undefined
const FRAMES = { phone: [390, 844], desktop: [1440, 900], tablet: [1024, 768] } as const
type Frame = keyof typeof FRAMES

interface Scene {
	name: string
	frames?: Frame[]
	/** Text on screen once the scene has loaded. */
	ready: string | RegExp
	ui: (app: CookTestApp, frame: Frame) => ReactElement
	act?: (app: CookTestApp, frame: Frame) => Promise<void>
}

const noop = () => {}
const cook = (recipeId: string, extra: Record<string, unknown> = {}) => (
	<CookScreen recipeId={recipeId} onClose={noop} onDone={noop} onNextDish={noop} {...extra} />
)
const done = (recipeId: string, meal?: { slotId: string; dishId?: string }) => (
	<DoneScreen recipeId={recipeId} meal={meal} onLeave={noop} />
)
const settle = (ms = 450) => new Promise((resolve) => setTimeout(resolve, ms))
const click = (name: string | RegExp) => userEvent.click(page.getByRole("button", { name }))

const scenes: Scene[] = [
	{
		name: "cook-step",
		ready: /Whisk in the eggs/,
		ui: (app) => cook(app.cook.recipes.pancakes, { step: 2 }),
	},
	{
		name: "cook-desktop-sheet",
		frames: ["tablet"],
		ready: /Whisk in the eggs/,
		ui: (app) => cook(app.cook.recipes.pancakes, { step: 2 }),
		act: async () => {
			await userEvent.keyboard("i")
		},
	},
	{
		name: "cook-phone-sheet-steps",
		frames: ["phone"],
		ready: /Whisk in the eggs/,
		ui: (app) => cook(app.cook.recipes.pancakes, { step: 2 }),
		act: async () => click("Steps and ingredients"),
	},
	{
		name: "cook-phone-sheet-ingredients",
		frames: ["phone"],
		ready: /Whisk in the eggs/,
		ui: (app) => cook(app.cook.recipes.pancakes, { step: 2 }),
		act: async () => {
			await click("Steps and ingredients")
			await userEvent.click(page.getByRole("tab", { name: "Ingredients" }))
		},
	},
	{
		name: "cook-timers-running",
		ready: /Melt a little butter/,
		ui: (app) => cook(app.cook.recipes.pancakes, { step: 4 }),
		act: async (app) => {
			await click(/Start First side timer/)
			app.clock.advance(35_000)
			await click(/Start Second side timer/)
			app.clock.advance(12_000)
		},
	},
	{
		name: "cook-timer-finished",
		ready: /Melt a little butter/,
		ui: (app) => cook(app.cook.recipes.pancakes, { step: 4 }),
		act: async (app) => {
			await click(/Start First side timer/)
			app.clock.advance(60_000)
			await click(/Start Second side timer/)
			app.clock.advance(61_000)
		},
	},
	{
		name: "cook-timer-options",
		ready: /Melt a little butter/,
		ui: (app) => cook(app.cook.recipes.pancakes, { step: 4 }),
		act: async (app) => {
			await click(/Start First side timer/)
			app.clock.advance(20_000)
			await click(/First side timer, step 4/)
		},
	},
	{
		name: "cook-stop-confirm",
		frames: ["phone", "desktop"],
		ready: /Melt a little butter/,
		ui: (app) => cook(app.cook.recipes.pancakes, { step: 4 }),
		act: async () => {
			await click(/Start First side timer/)
			await click("Close cooking")
		},
	},
	{
		name: "cook-last-step",
		ready: /Stack and serve warm/,
		ui: (app) => cook(app.cook.recipes.pancakes, { step: 5 }),
	},
	{
		name: "cook-handoff",
		ready: /Simmer, covered/,
		ui: (app) =>
			cook(app.cook.recipes.rice, {
				step: 2,
				meal: { slotId: app.cook.slots.curryNight, dishId: app.cook.dishes.rice },
			}),
		act: async (app) => {
			await click(/^Start .* timer/)
			app.clock.advance(95_000)
			await click("Next step")
			await settle()
			await click("Steamed rice done")
		},
	},
	{
		name: "cook-no-steps",
		frames: ["phone"],
		ready: /No steps for this recipe yet/,
		ui: (app) =>
			cook(app.fake.db.insert("recipes", { title: "Toast", steps: [], ingredients: [] })),
	},
	{
		name: "done-first-cook",
		ready: /your 1st time/,
		ui: (app) => done(app.cook.recipes.limeWater),
	},
	{
		name: "done-12th-cook",
		ready: /your 12th time/,
		ui: (app) =>
			done(app.cook.recipes.pancakes, {
				slotId: app.cook.slots.tonight,
				dishId: app.cook.dishes.pancakes,
			}),
	},
	{
		name: "done-31st-cook",
		ready: /your 31st time/,
		ui: (app) => done(app.cook.recipes.ragu),
	},
	{
		name: "done-failed",
		ready: /your 31st time/,
		ui: (app) => done(app.cook.recipes.ragu),
		act: async (app) => {
			app.fake.failNext(
				"cookLogs:createManualLog",
				fakeDomainError("server_busy", "Buna is busy. Try again."),
			)
			await userEvent.click(page.getByRole("button", { name: "Liked it" }))
			await click("Save")
		},
	},
]

afterEach(() => {
	document.documentElement.removeAttribute("data-theme")
})

describe.skipIf(!OUT)("Cook shots", () => {
	for (const scene of scenes)
		test(scene.name, { timeout: 60_000 }, async () => {
			for (const frame of scene.frames ?? (["phone", "desktop"] as Frame[])) {
				const [width, height] = FRAMES[frame]
				await page.viewport(width, height)
				for (const scheme of ["light", "dark"] as const) {
					localStorage.clear()
					sessionStorage.clear()
					document.documentElement.dataset.theme = scheme
					const app = cookTestApp()
					const screen = await render(<app.Providers>{scene.ui(app, frame)}</app.Providers>)
					await expect.element(page.getByText(scene.ready).first()).toBeVisible()
					await settle()
					await scene.act?.(app, frame)
					await settle(700)
					await page.screenshot({ path: `${OUT}/${scene.name}-${width}x${height}-${scheme}.png` })
					await screen.unmount()
				}
			}
		})
})
