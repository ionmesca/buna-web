// Shopping in the whole app: what is ticked goes into the bag, the dishes under it close their rings, a
// thing opens by itself beside the list or as a sheet, and what is used up at home goes from the shelf
// onto the list.
import "@/design-system/styles/app.css"
import "./shell.css"
import { createMemoryHistory } from "@tanstack/react-router"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { cleanup, render } from "vitest-browser-react"
import { DemoApp } from "../../fixtures/household/demo-world"

afterEach(async () => {
	await cleanup()
	await page.viewport(414, 896)
})

async function openAt(path: string, width: number, height: number) {
	await page.viewport(width, height)
	const history = createMemoryHistory({ initialEntries: [path] })
	await render(<DemoApp path={path} history={history} />)
	return { at: () => history.location.href }
}

const card = (name: string) => page.getByRole("complementary", { name })
const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true })
/** The count as it is read out. */
const bagHolds = (things: number) =>
	expect.element(page.getByText(`${things} of 20`, { exact: true }).last()).toBeInTheDocument()
const inTheBag = () => document.querySelectorAll("[data-in-the-bag]").length
const flying = () => document.querySelectorAll("[data-flying]").length

test("on a computer the check ticks: the thing flies into the bag, and its dish has one less to buy", async () => {
	await openAt("/shopping", 1440, 900)
	const bag = card("In the bag")
	await bagHolds(3)
	const before = inTheBag()
	const tacos = bag.getByRole("button", { name: /^Fish tacos, \d+ left/ })
	const left = () => Number(/, (\d+) left/.exec(tacos.element().ariaLabel ?? "")?.[1])
	const toBuy = left()
	await button("Red cabbage, 0.5").click()
	await expect.element(button("Red cabbage, 0.5")).toHaveAttribute("aria-pressed", "true")
	await expect.poll(flying).toBe(1)
	await bagHolds(4)
	expect(inTheBag()).toBe(before + 1)
	expect(left()).toBe(toBuy - 1)
	await expect.poll(flying).toBe(0)
	await button("Red cabbage, 0.5").click()
	await expect.poll(inTheBag).toBe(before)
})

test("a press on a dish sets the other things aside, and the same press brings them back", async () => {
	await openAt("/shopping", 1440, 900)
	const rice = card("In the bag").getByRole("button", { name: /^Mexican red rice/ })
	const seen = (name: string) =>
		getComputedStyle(
			button(new RegExp(`^About ${name}`))
				.element()
				.querySelector("[data-food]") as Element,
		).opacity
	await rice.click()
	await expect.element(rice).toHaveAttribute("aria-pressed", "true")
	await expect.poll(() => seen("Eggs")).toBe("0.3")
	expect(seen("Garlic")).toBe("1")
	await rice.click()
	await expect.poll(() => seen("Eggs")).toBe("1")
})

test("on a computer the row opens the thing in the bag's place; Esc, Got it and Already have it close it", async () => {
	await openAt("/shopping", 1440, 900)
	const row = (name: string) => button(new RegExp(`^About ${name}`))
	await row("Garlic").click()
	const garlic = card("Produce")
	await expect.element(garlic.getByRole("heading", { name: "Garlic" })).toBeVisible()
	await expect.element(row("Garlic")).toHaveAttribute("aria-expanded", "true")
	expect(card("In the bag").query()).toBeNull()
	await userEvent.keyboard("{Escape}")
	await expect.element(card("In the bag")).toBeVisible()
	await expect.element(row("Garlic")).toHaveFocus()

	await row("Garlic").click()
	await garlic.getByRole("button", { name: "Got it" }).click()
	await bagHolds(4)

	await row("Basil").click()
	await garlic.getByRole("button", { name: "Already have it" }).click()
	await bagHolds(5)
	await page.getByRole("tab", { name: "Pantry" }).click()
	await expect.element(page.getByRole("button", { name: /^Basil, / }).first()).toBeVisible()
})

test("a dish of the thing opens its recipe over it: the list stays, and Esc goes back one at a time", async () => {
	const { at } = await openAt("/shopping", 1440, 900)
	const row = (name: string) => button(new RegExp(`^About ${name}`))
	const recipe = () => document.querySelector("[data-slot=detail]:not([data-leaving])")
	await row("Limes").click()
	const dish = card("Produce").getByRole("button", { name: /^Fish tacos/ })
	await dish.click()
	await expect.poll(recipe).not.toBeNull()
	expect(at()).toMatch(/^\/shopping\?read=/)
	await expect.element(row("Garlic")).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.poll(recipe).toBeNull()
	expect(at()).toBe("/shopping")
	await expect.element(dish).toHaveFocus()
	// Another thing pressed in the list takes the recipe's place.
	await dish.click()
	await expect.poll(recipe).not.toBeNull()
	await row("Garlic").click()
	await expect.poll(recipe).toBeNull()
	await expect.element(card("Produce").getByRole("heading", { name: "Garlic" })).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.element(card("In the bag")).toBeVisible()
})

test("without room for a card the thing's sheet gives way to the recipe", async () => {
	const { at } = await openAt("/shopping", 900, 700)
	await button(/^About Limes/).click()
	const sheet = page.getByRole("dialog", { name: "Produce" })
	await sheet.getByRole("button", { name: /^Fish tacos/ }).click()
	await expect.element(sheet).not.toBeInTheDocument()
	expect(at()).toMatch(/^\/shopping\?read=/)
})

test("grouped by recipe, a thing flies from the row that was pressed", async () => {
	await openAt("/shopping?group=recipe", 1440, 900)
	const rows = button(/^Garlic, /)
	await expect.poll(() => rows.elements().length).toBe(2)
	const lower = rows.nth(1).element()
	const { top, bottom } = lower.getBoundingClientRect()
	await rows.nth(1).click()
	await expect.poll(flying).toBe(1)
	const flyer = document.querySelector("[data-flying]") as HTMLElement
	const effect = flyer.getAnimations()[0]?.effect as KeyframeEffect
	const from = /translate\([^,]+, ([\d.-]+)px/.exec(String(effect.getKeyframes()[0]?.transform))
	const y = Number(from?.[1]) + flyer.offsetHeight / 2
	expect(y).toBeGreaterThan(top)
	expect(y).toBeLessThan(bottom)
})

for (const [width, height] of [
	[375, 547],
	[320, 568],
] as const)
	test(`on a phone of ${width} × ${height} a thing's two buttons are in sight whatever it is for`, async () => {
		await openAt("/shopping", width, height)
		await button("About Garlic").click()
		const sheet = page.getByRole("dialog", { name: "Produce" })
		for (const name of ["Got it", "Already have it"]) {
			const verb = sheet.getByRole("button", { name })
			await expect
				.poll(() => verb.element().getBoundingClientRect().bottom)
				.toBeLessThanOrEqual(height)
		}
	})

test("on a phone the whole row ticks, the picture opens the thing, and the bag stands over the list", async () => {
	await openAt("/shopping", 390, 844)
	await bagHolds(3)
	await button("Garlic, 4 cloves").click()
	await bagHolds(4)
	await button("About Limes").click()
	const sheet = page.getByRole("dialog", { name: "Produce" })
	await expect.element(sheet.getByRole("heading", { name: "Limes" })).toBeVisible()
	await sheet.getByRole("button", { name: "Got it" }).click()
	await expect.element(sheet).not.toBeInTheDocument()
	await bagHolds(5)
})

test("used up on the shelf, a thing goes onto the list, and Undo stands it back", async () => {
	await openAt("/shopping?tab=pantry", 1440, 900)
	const shelf = card("From your shelf")
	const oil = shelf.getByRole("button", { name: /^Olive oil, used up/ })
	const rows = page.getByRole("button", { name: /^Olive oil, / })
	await oil.click()
	await expect.element(oil).not.toBeInTheDocument()
	await expect.poll(() => rows.elements().length).toBe(0)
	const said = page.getByRole("listitem", { name: "Moved Olive oil to list" })
	await said.getByRole("button", { name: "Undo" }).click()
	await expect.element(oil).toBeVisible()
})

test("a double tap on the shelf takes one thing, not the next that moves into its place", async () => {
	await openAt("/shopping?tab=pantry", 390, 844)
	const things = page.getByRole("button", { name: /, used up: put it on the list$/ })
	await expect.element(things.first()).toBeVisible()
	const names = () => things.elements().map((thing) => thing.getAttribute("aria-label"))
	const [first, second] = names()
	const { x, y, width, height } = things.first().element().getBoundingClientRect()
	const tap = () => {
		const at = { clientX: x + width / 2, clientY: y + height / 2, bubbles: true, detail: 1 }
		document.elementFromPoint(at.clientX, at.clientY)?.dispatchEvent(new MouseEvent("click", at))
	}
	tap()
	await expect.poll(names).not.toContain(first)
	tap()
	await new Promise((resolve) => setTimeout(resolve, 600))
	expect(names()[0]).toBe(second)
	tap()
	await expect.poll(names).not.toContain(second)
})
