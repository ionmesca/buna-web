// Cook in the whole app: it takes the page's place and gives it back, put down it waits in its pill on
// every page, and the evening and the recipe it belongs to lead back to it too. Finished, one tap says how
// it was, and the evening knows.
import "@/design-system/styles/app.css"
import "./shell.css"
import { createMemoryHistory } from "@tanstack/react-router"
import { afterEach, beforeEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import type { FakeBackend } from "@/backend/fake"
import { cooksInHand } from "@/lib/cook-in-hand"
import { DemoApp } from "../../fixtures/household/demo-world"
import { shellPreferences } from "./preferences"

const forget = () => {
	for (const { key } of cooksInHand.get()) cooksInHand.drop(key)
	localStorage.clear()
	sessionStorage.clear()
}
beforeEach(forget)
// A test may end while a page still moves.
afterEach(async () => {
	await expect.poll(() => document.documentElement.matches(":active-view-transition")).toBe(false)
	forget()
})

async function openAt(path: string, width: number, height: number, latencyMs = 0) {
	await page.viewport(width, height)
	const history = createMemoryHistory({ initialEntries: [path] })
	let hold = () => () => {}
	const arrange = (fake: FakeBackend) => {
		hold = fake.hold
	}
	await render(<DemoApp {...{ path, history, arrange, latencyMs }} />)
	return {
		at: () => history.location.href,
		go: (to: string) => history.push(to),
		/** Every write from now on waits for the call this returns. */
		hold: () => hold(),
	}
}

const putDown = () => page.getByRole("button", { name: "Put it down for a moment" })
const pill = () => page.getByRole("button", { name: /^Back to cooking .+ Step \d/ })
const step = (n: number) => page.getByRole("listitem", { name: `Current step ${n}` })
/** The evening beside the list has the one big Cook. */
const cook = (name: "Cook" | "Back to cooking") => page.getByRole("link", { name, exact: true })
const rooms = () => page.getByRole("navigation", { name: "Rooms" })

test("on a computer Cook takes the page's card, the sidebar folds, and put down it leads back from any page", async () => {
	const { at, go } = await openAt("/plan", 1440, 900)
	await cook("Cook").click()
	await expect.element(step(1)).toBeVisible()
	// The room it was opened from stays marked, in a sidebar of icons that is not the person's own choice.
	await expect.element(rooms().getByRole("link", { name: /^Plan/ })).toHaveAttribute("aria-current")
	await expect.poll(() => rooms().element().getBoundingClientRect().width).toBeLessThan(80)
	expect(shellPreferences.get().folded).toBe(false)
	expect(pill().query()).toBeNull()

	await page.getByRole("button", { name: "Next step" }).click()
	await putDown().click()
	await expect.poll(at).toBe("/plan")
	await expect.element(pill()).toBeVisible()
	await expect.element(cook("Back to cooking")).toBeVisible()
	await expect.poll(() => rooms().element().getBoundingClientRect().width).toBeGreaterThan(150)

	go("/shopping")
	await expect.element(page.getByText("Limes").first()).toBeVisible()
	await pill().click()
	await expect.element(step(2)).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.poll(at).toBe("/shopping")
	await page.getByRole("button", { name: "Stop cooking" }).click()
	await expect.poll(() => pill().elements().length).toBe(0)
	// ✕ went with the pill; the keyboard goes on from its neighbour.
	await expect.element(page.getByRole("button", { name: "Ask Buna" })).toHaveFocus()
	go("/plan")
	await expect.element(cook("Cook")).toBeVisible()
})

test("on a phone Cook has the whole screen; put down, the pill stands over the bar and the recipe leads back", async () => {
	const { at } = await openAt("/library", 390, 844)
	await page
		.getByRole("link", { name: /Red lentil dal/ })
		.first()
		.click()
	await page.getByRole("button", { name: "Start cooking" }).click()
	await expect.element(step(1)).toBeVisible()
	await expect.poll(() => rooms().elements().length).toBe(0)
	await page.getByRole("button", { name: "Next step" }).click()
	await putDown().click()
	await expect.poll(at).toMatch(/^\/recipes\/[^/]+$/)
	await expect
		.element(page.getByRole("button", { name: "Back to cooking", exact: true }))
		.toBeVisible()
	const box = () => document.querySelector("[data-cook-pill]")?.getBoundingClientRect()
	await expect.poll(() => box()?.height).toBe(56)
	expect((box()?.bottom ?? 0) < 844).toBe(true)
	await page.getByRole("button", { name: "Back to cooking", exact: true }).click()
	await expect.element(step(2)).toBeVisible()
})

test("opened from a recipe, Cook comes up once", async () => {
	const start = document.startViewTransition.bind(document)
	const moves: string[] = []
	document.startViewTransition = ((options: StartViewTransitionOptions) => {
		moves.push(...(options.types ?? []))
		return start(options)
	}) as typeof document.startViewTransition
	try {
		await openAt("/recipes/red-lentil-dal", 390, 844)
		await page.getByRole("button", { name: "Start cooking" }).click()
		await expect.element(step(1)).toBeVisible()
		// Long enough for Cook to have written its step into the address.
		await new Promise((resolve) => setTimeout(resolve, 300))
		expect(moves).toEqual(["cook-up"])
	} finally {
		document.startViewTransition = start
	}
})

/** Whether Cook, on its way up, showed anything but its steps: every frame until what is returned is called. */
function watchCook() {
	const seen = new Set<string>()
	let frame = 0
	const look = () => {
		if (document.querySelector("[data-skeleton]")) seen.add("a skeleton")
		const steps = document.querySelector("[data-steps]")
		if (steps) seen.add("steps")
		for (let at = steps; at; at = at.parentElement)
			if (getComputedStyle(at).opacity !== "1") seen.add("steps that fade in")
		frame = requestAnimationFrame(look)
	}
	look()
	return () => {
		cancelAnimationFrame(frame)
		return [...seen]
	}
}

test("from the Plan and from its pill, Cook comes up with its steps however slow the line", async () => {
	const LINE_MS = 250
	await openAt("/plan", 390, 844, LINE_MS)
	const loaded = () => new Promise((resolve) => setTimeout(resolve, 3 * LINE_MS))
	await expect.element(cook("Cook")).toBeVisible()
	await loaded()
	const fromPlan = watchCook()
	await cook("Cook").click()
	await expect.element(step(1)).toBeVisible()
	await loaded()
	expect(fromPlan()).toEqual(["steps"])

	await page.getByRole("button", { name: "Next step" }).click()
	await putDown().click()
	await expect.element(pill()).toBeVisible()
	await loaded()
	const fromPill = watchCook()
	await pill().click()
	await expect.element(step(2)).toBeVisible()
	await loaded()
	expect(fromPill()).toEqual(["steps"])
})

test("on a phone's Plan the pill stands in for tonight's Cook, until it is stopped", async () => {
	await openAt("/plan", 390, 844)
	await cook("Cook").click()
	await page.getByRole("button", { name: "Next step" }).click()
	await putDown().click()
	await expect.element(pill()).toBeVisible()
	expect(cook("Cook").query()).toBeNull()
	await page.getByRole("button", { name: "Stop cooking" }).click()
	await expect.element(cook("Cook")).toBeVisible()
	expect(pill().query()).toBeNull()
})

test("finished, one tap says how it was; the evening shows it, and a second tap there takes it back", async () => {
	const { at } = await openAt("/plan", 1440, 900)
	await cook("Cook").click()
	await expect.element(step(1)).toBeVisible()
	const next = page.getByRole("button", { name: "Next step" })
	while (next.query()) await next.click()
	// A press on the heels of the last Next is a double tap, never the finish.
	await new Promise((resolve) => setTimeout(resolve, 600))
	await page.getByRole("button", { name: "I cooked it" }).click()
	await expect.element(page.getByRole("heading", { name: "Enjoy your meal" })).toBeVisible()
	await page.getByRole("button", { name: "Loved it" }).click()
	await expect.poll(at).toBe("/plan")
	const loved = page.getByRole("button", { name: "Loved it" })
	await expect.element(loved).toHaveAttribute("aria-pressed", "true")
	expect(pill().query()).toBeNull()
	await loved.click()
	await expect.element(loved).toHaveAttribute("aria-pressed", "false")
})

test("put down while the finish is still being written, nothing calls back to Cook", async () => {
	const { at, hold } = await openAt("/plan", 1440, 900)
	await cook("Cook").click()
	await expect.element(step(1)).toBeVisible()
	const next = page.getByRole("button", { name: "Next step" })
	while (next.query()) await next.click()
	await new Promise((resolve) => setTimeout(resolve, 600))
	const written = hold()
	await page.getByRole("button", { name: "I cooked it" }).click()
	await userEvent.keyboard("{Escape}")
	await expect.poll(at).toBe("/plan")
	written()
	// The dish is cooked all the same, and the pill goes with it.
	await expect.element(page.getByRole("button", { name: "Loved it" })).toBeVisible()
	await expect.poll(() => pill().elements().length).toBe(0)
	expect(at()).toBe("/plan")
})

test("opened again from its pill while the finish is still being written, it goes on to Done", async () => {
	const { at, hold } = await openAt("/plan", 1440, 900)
	await cook("Cook").click()
	await expect.element(step(1)).toBeVisible()
	const next = page.getByRole("button", { name: "Next step" })
	while (next.query()) await next.click()
	await new Promise((resolve) => setTimeout(resolve, 600))
	const first = at()
	const written = hold()
	await page.getByRole("button", { name: "I cooked it" }).click()
	await userEvent.keyboard("{Escape}")
	await pill().first().click()
	await expect.poll(at).toMatch(/\/cook\?/)
	// Here by the recipe's id, there by its name.
	expect(at().split("?")[0]).not.toBe(first.split("?")[0])
	written()
	await expect.poll(at).toMatch(/\/done\?/)
})

test("a finish that is written while another dish cooks leaves that one alone", async () => {
	const { at, go, hold } = await openAt("/plan", 1440, 900)
	await cook("Cook").click()
	await expect.element(step(1)).toBeVisible()
	const next = page.getByRole("button", { name: "Next step" })
	while (next.query()) await next.click()
	await new Promise((resolve) => setTimeout(resolve, 600))
	const written = hold()
	await page.getByRole("button", { name: "I cooked it" }).click()
	go("/recipes/mushroom-risotto/cook")
	await expect.element(page.getByText("Mushroom risotto").first()).toBeVisible()
	written()
	// Time enough for the finish to lead somewhere, if it did.
	await new Promise((resolve) => setTimeout(resolve, 800))
	expect(at()).toMatch(/^\/recipes\/mushroom-risotto\/cook/)
	await expect.element(step(1)).toBeVisible()
})
