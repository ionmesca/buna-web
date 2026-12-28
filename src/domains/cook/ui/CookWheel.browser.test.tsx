// How the wheel of steps moves and what stands around it: a pointer move glides and can be caught,
// a key is there at once, no card or photo is rebuilt on the way, the wheel takes the keyboard, the
// timers share Next's row while they fit, and a live call shows beside Next with Mute and End.
import "@/design-system/styles/app.css"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { loadVoiceAdapters } from "@/backend/voice-live"
import { VoiceHost } from "@/domains/voice"
import { type CookTestApp, cookTestApp } from "../../../../fixtures/household/cook-app"
import { createVoiceApp, enableVoice } from "../../../../fixtures/household/voice"
import { CookScreen, type CookScreenProps } from "./CookScreen"

const DOT =
	"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="

beforeEach(async () => {
	localStorage.clear()
	sessionStorage.clear()
	await page.viewport(390, 844)
})

type Picked = Partial<CookScreenProps> & { recipeId: string }

async function mount(pick: (app: CookTestApp) => Picked, call?: ReturnType<typeof createVoiceApp>) {
	const app = cookTestApp()
	const cook = (
		<app.Providers>
			<CookScreen onClose={vi.fn()} onDone={vi.fn()} onNextDish={vi.fn()} {...pick(app)} />
		</app.Providers>
	)
	await render(
		call ? (
			<call.Providers>
				<VoiceHost chatOnScreen={false} plusOpen={false} />
				{cook}
			</call.Providers>
		) : (
			cook
		),
	)
	await expect.element(current(/\d/)).toBeVisible()
	// The cards change height when the font arrives, and the wheel settles again.
	await document.fonts.ready
	return app
}

const current = (n: RegExp | number) =>
	page.getByRole("listitem", {
		name: new RegExp(`^Current step ${n instanceof RegExp ? n.source : n}`),
	})
const wheel = () => page.getByRole("region", { name: "Steps" }).element()
const cards = () => [...wheel().querySelectorAll<HTMLElement>("[data-step]")]
const topOf = (step: number) => cards()[step - 1]?.getBoundingClientRect().top ?? Number.NaN
const next = () => page.getByRole("button", { name: "Next step" })
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
const gliding = () => wheel().querySelector("ol")?.getAnimations().length === 1

describe("moving", () => {
	test("Next glides to the reading line; a key is there at once", async () => {
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes }))
		const line = topOf(1)
		;(next().element() as HTMLElement).click()
		await expect.poll(gliding).toBe(true)
		await frame()
		expect(topOf(2)).toBeGreaterThan(line + 20)
		await expect.poll(gliding, { timeout: 3000 }).toBe(false)
		expect(topOf(2)).toBeCloseTo(line, 0)

		await userEvent.keyboard("j")
		await expect.element(current(3)).toBeVisible()
		expect(gliding()).toBe(false)
		expect(topOf(3)).toBeCloseTo(line, 0)
	})

	test("a hand on the wheel catches a glide where it is seen", async () => {
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes }))
		const line = topOf(1)
		;(next().element() as HTMLElement).click()
		await expect.poll(gliding).toBe(true)
		// Held part of the way: on a busy machine a few frames can outlast the whole glide.
		const [glide] = wheel().querySelector("ol")?.getAnimations() ?? []
		glide?.pause()
		if (glide) glide.currentTime = Number(glide.effect?.getComputedTiming().duration) / 4
		await frame()
		const seen = topOf(2)
		wheel().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))
		expect(gliding()).toBe(false)
		expect(Math.abs(topOf(2) - seen)).toBeLessThan(3)
		expect(topOf(2)).toBeGreaterThan(line)
		await new Promise((resolve) => setTimeout(resolve, 300))
		expect(Math.abs(topOf(2) - seen)).toBeLessThan(3) // it stays with the hand
	})

	test("a hand that catches a glide keeps it, also when the room changes in the same frame", async () => {
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes }))
		const line = topOf(1)
		;(next().element() as HTMLElement).click()
		await expect.poll(gliding).toBe(true)
		// Held part of the way: on a busy machine a few frames can outlast the whole glide.
		const [glide] = wheel().querySelector("ol")?.getAnimations() ?? []
		glide?.pause()
		if (glide) glide.currentTime = Number(glide.effect?.getComputedTiming().duration) / 4
		await frame()
		const seen = topOf(2)
		;(cards()[3] as HTMLElement).style.minHeight = "400px" // it is measured again in this frame
		wheel().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))
		expect(gliding()).toBe(false)
		expect(Math.abs(topOf(2) - seen)).toBeLessThan(3)
		expect(topOf(2)).toBeGreaterThan(line)
		await new Promise((resolve) => setTimeout(resolve, 300))
		expect(Math.abs(topOf(2) - seen)).toBeLessThan(3) // it stays with the hand
	})

	test("no card and no photo is rebuilt on the way", async () => {
		await mount((app) => {
			const recipe = app.fake.db.get(app.cook.recipes.pancakes) as unknown as { steps: object[] }
			app.fake.db.patch(app.cook.recipes.pancakes, {
				steps: recipe.steps.map((step) => ({ ...step, imageUrl: DOT })),
			})
			return { recipeId: app.cook.recipes.pancakes }
		})
		const photos = () => cards().map((card) => card.querySelector("img"))
		const before = { cards: cards(), photos: photos(), heights: cards().map((c) => c.offsetHeight) }
		await userEvent.click(next())
		await userEvent.keyboard("j")
		;(page.getByRole("button", { name: /^Step 2\. / }).element() as HTMLElement).click()
		await expect.element(current(2)).toBeVisible()
		expect(cards()).toEqual(before.cards)
		expect(photos().every((photo, i) => photo !== null && photo === before.photos[i])).toBe(true)
		expect(cards().map((c) => c.offsetHeight)).toEqual(before.heights)
	})

	test("Tab reaches the wheel, and Cook's keys work from it", async () => {
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes }))
		await userEvent.keyboard("{Tab}")
		expect(document.activeElement).toBe(wheel())
		await userEvent.keyboard("{ArrowDown}")
		await expect.element(current(2)).toBeVisible()
	})

	test("the wheel makes room when the timers and Next take more of it", async () => {
		await page.viewport(1440, 900)
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 4 }))
		const room = () =>
			Number.parseFloat(document.documentElement.style.getPropertyValue("--cook-stack-clear"))
		const before = room()
		await page.viewport(720, 900)
		await userEvent.click(page.getByRole("button", { name: /Start First side timer/ }))
		await userEvent.click(page.getByRole("button", { name: /Start Second side timer/ }))
		await page.viewport(390, 844)
		await expect.poll(room).toBeGreaterThan(before + 40)
	})
})

describe("the place in a long step", () => {
	const LONG = "Whisk the flour with the salt. ".repeat(26).trim()
	const PHONES = [
		[375, 667],
		[390, 844],
	] as const
	/** A short step with a timer, a long one with two, a short one and a long last one. */
	const longCook = (step?: number) => (app: CookTestApp) => {
		const timer = (id: string) => ({ id, label: id, durationMinutes: 5 })
		app.fake.db.patch(app.cook.recipes.pancakes, {
			steps: [
				{ text: "Boil the kettle.", timers: [timer("Boil")] },
				{ text: LONG, timers: [timer("First"), timer("Second")] },
				{ text: "Chop." },
				{ text: `${LONG} ${LONG}`, tip: "The very end.", timers: [timer("Bake"), timer("Turn")] },
			],
		})
		return { recipeId: app.cook.recipes.pancakes, step }
	}
	const button = (name: RegExp) => page.getByRole("button", { name })
	const rested = () => new Promise((resolve) => setTimeout(resolve, 400))
	const scrollBy = async (px: number) => {
		// Told in the next frame, which a busy machine can take long over.
		const told = new Promise((resolve) =>
			wheel().addEventListener("scroll", resolve, { once: true }),
		)
		wheel().scrollTop += px
		await told
		await rested()
		return topOf(2)
	}

	test.each(PHONES)("%i × %i: a timer started or stopped leaves it alone", async (...size) => {
		await page.viewport(...size)
		await mount(longCook())
		await userEvent.click(button(/^Start Boil/))
		await userEvent.keyboard("j")
		const reading = await scrollBy(300)
		await userEvent.click(button(/^Boil timer/))
		await userEvent.click(button(/^Stop timer/))
		await expect.element(button(/^Boil timer/)).not.toBeInTheDocument()
		await userEvent.click(button(/^Start First/))
		await userEvent.click(button(/^Start Second/))
		await expect.element(button(/^Second timer/)).toBeVisible()
		await rested()
		expect(topOf(2)).toBeCloseTo(reading, 0)
	})

	test("scrolling back into it does not jump to its top", async () => {
		await mount(longCook(3))
		const below = topOf(2)
		await scrollBy(-200)
		await expect.element(current(2)).toBeVisible()
		await rested()
		expect(topOf(2)).toBeCloseTo(below + 200, 0)
	})

	test.each(PHONES)("%i × %i: a phone turned on its side and back keeps it", async (w, h) => {
		await page.viewport(w, h)
		await mount(longCook(2))
		const rest = topOf(2)
		const turn = async () => {
			await page.viewport(h, w)
			await rested()
			await expect.element(current(2)).toBeVisible()
			await page.viewport(w, h)
			await rested()
		}
		await turn()
		expect(topOf(2)).toBeCloseTo(rest, 0)
		const reading = await scrollBy(300)
		await turn()
		expect(Math.abs(topOf(2) - reading)).toBeLessThan(3)
	})

	test("turned while the wheel still moves, the step stays", async () => {
		await page.viewport(375, 667)
		await mount(longCook(2))
		await rested()
		// The scroll is told once the cards have their new widths, before the new room is measured.
		wheel().scrollTop += 500
		;(wheel() as HTMLElement).style.width = "667px"
		await rested()
		await expect.element(current(2)).toBeVisible()
	})

	test.each([...PHONES, [1440, 900] as const])(
		"%i × %i: the last step can be read to its end, above its timers",
		async (...size) => {
			await page.viewport(...size)
			await mount(longCook(4))
			await userEvent.click(button(/^Start Bake/))
			await userEvent.click(button(/^Start Turn/))
			await expect.element(button(/^Turn timer/)).toBeVisible()
			await rested()
			await scrollBy(9999)
			const end = cards()[3]?.getBoundingClientRect().bottom ?? Number.NaN
			const tops = [/^Bake timer/, /^Turn timer/, /^I cooked it/].map(
				(name) => button(name).element().getBoundingClientRect().top,
			)
			expect(end).toBeLessThan(Math.min(...tops) - 56)
		},
	)
})

describe("around the wheel", () => {
	test("one timer stands over Next on a phone, and in its row on a desktop", async () => {
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes, step: 2 }))
		const middle = (el: Element) => {
			const box = el.getBoundingClientRect()
			return Math.round(box.top + box.height / 2)
		}
		const start = page.getByRole("button", { name: /Start Rest the batter timer/ })
		expect(middle(next().element()) - middle(start.element())).toBeGreaterThan(56)
		await page.viewport(1440, 900)
		await expect.poll(() => middle(start.element()) - middle(next().element())).toBe(0)
	})

	test.each([390, 1440])("a dinner of two dishes names the next one, %i wide", async (width) => {
		await page.viewport(width, 844)
		await mount((app) => ({
			recipeId: app.cook.recipes.rice,
			meal: { slotId: app.cook.slots.curryNight, dishId: app.cook.dishes.rice },
		}))
		await expect.element(page.getByText(/^Chicken katsu curry next/)).toBeVisible()
	})

	test("a live call stands beside Next; its face opens Mute and End", async () => {
		enableVoice({ consented: true })
		const call = createVoiceApp()
		vi.stubEnv("VITE_FAKE_BACKEND", "1")
		vi.stubGlobal("__bunaVoice", call.voice)
		await loadVoiceAdapters({ mode: "fake", backend: { client: call.runtime.client } })
		await mount((app) => ({ recipeId: app.cook.recipes.pancakes }), call)
		const face = page.getByRole("button", { name: "Voice controls" })
		await expect.element(face).not.toBeInTheDocument()
		// Voice loads after the page; a press before that is told to try again.
		await expect
			.poll(async () => (await call.runner.run("talk_to_buna", {}, { source: "pointer" })).ok)
			.toBe(true)
		await expect.element(face).toBeVisible()
		const [a, b] = [face, next()].map((it) => it.element().getBoundingClientRect())
		expect(a && b && a.top < b.bottom && b.top < a.bottom && a.right < b.left).toBe(true)
		await expect.element(face).toHaveAttribute("aria-expanded", "false")
		await userEvent.click(face)
		await expect.element(page.getByRole("button", { name: "Mute microphone" })).toBeVisible()
		await expect.element(page.getByRole("button", { name: "End voice session" })).toBeVisible()
		await call.runner.run("end_voice", {}, { source: "pointer" })
		await expect.element(face).not.toBeInTheDocument()
	})
})
