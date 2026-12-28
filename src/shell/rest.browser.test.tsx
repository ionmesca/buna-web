// The card that rests beside a room's list (the evening, a day of the calendar), in the real app: where
// the window has no room for it the same things open over the page, and nothing is left out.
import "@/design-system/styles/app.css"
import { createMemoryHistory } from "@tanstack/react-router"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { cleanup, render } from "vitest-browser-react"
import { DemoApp } from "../../fixtures/household/demo-world"

afterEach(async () => {
	await cleanup()
	await page.viewport(414, 896)
})

async function openAt(path: string, width: number) {
	await page.viewport(width, 800)
	const history = createMemoryHistory({ initialEntries: [path] })
	await render(<DemoApp path={path} history={history} />)
	return { at: () => history.location.href }
}

/** The one that is looked at: a room kept hidden keeps its own, hidden too. */
const card = () =>
	[...document.querySelectorAll<HTMLElement>(".rest-card")].find((one) => one.checkVisibility()) ??
	null
const recipe = () => document.querySelector("[data-slot=detail]:not([data-leaving])")
const days = page.getByRole("table").getByRole("button", { name: /^\d+ \w+: (?!nothing)/ })
const strip = page.getByRole("group", { name: "The coming evenings" })
const focused = () => document.activeElement

for (const width of [720, 1024])
	test(`a window of ${width} px has no second card: the evenings, tonight's Cook and a calendar's day are all there`, async () => {
		await openAt("/plan", width)
		await expect.element(strip).toBeVisible()
		await expect.element(page.getByRole("link", { name: "Cook", exact: true })).toBeVisible()
		expect(card()).toBeNull()
		await page.getByRole("button", { name: "Calendar" }).click()
		await days.last().click()
		await expect
			.element(page.getByRole("dialog").getByRole("button", { name: "Add a meal" }))
			.toBeVisible()
	})

test("without a second card, a sheet gives way to the recipe it opened, and stays away after it", async () => {
	const { at } = await openAt("/plan", 1024)
	const link = () => page.getByRole("dialog").getByRole("link", { name: "Recipe", exact: true })
	const evenings = strip.getByRole("button", { name: /^(?!Today).*: (?!nothing)/i })
	await evenings.last().click()
	await link().click()
	await expect.poll(recipe).not.toBeNull()
	await expect.poll(() => page.getByRole("dialog").elements().length).toBe(0)
	await userEvent.keyboard("{Escape}")
	await expect.poll(recipe).toBeNull()
	expect(at()).toBe("/plan")
	await page.getByRole("button", { name: "Calendar" }).click()
	await days.last().click()
	const dish = () => page.getByRole("dialog").element().querySelector("a[href*='/recipes/']")
	await expect.poll(dish).toBeTruthy()
	await userEvent.click(dish() as HTMLElement)
	await expect.poll(recipe).not.toBeNull()
	await expect.poll(() => page.getByRole("dialog").elements().length).toBe(0)
	await userEvent.keyboard("{Escape}")
	await expect.poll(recipe).toBeNull()
	expect(page.getByRole("dialog").elements()).toHaveLength(0)
})

test("a window that grows gets the card, and one that shrinks keeps what was in it", async () => {
	await openAt("/plan", 1024)
	await expect.element(strip).toBeVisible()
	await page.viewport(1440, 800)
	await expect.poll(card).not.toBeNull()
	// The stickers go with it: over the page or in the card, never both.
	await expect.poll(() => strip.elements().length).toBe(1)
	expect(card()?.contains(strip.element())).toBe(true)
	await page.viewport(1024, 800)
	await expect.poll(card).toBeNull()
	await expect.element(strip).toBeVisible()
})

test("another day pressed under an open recipe closes the recipe and shows that day", async () => {
	const { at } = await openAt("/plan?view=calendar", 1440)
	await days.nth(0).click()
	const first = card()?.getAttribute("aria-label")
	await userEvent.click(card()?.querySelector("a[href*='/recipes/']") as HTMLElement)
	await expect.poll(recipe).not.toBeNull()
	await days.nth(1).click()
	await expect.poll(recipe).toBeNull()
	expect(at()).toBe("/plan?view=calendar")
	expect(card()?.getAttribute("aria-label")).not.toBe(first)
})

test("the keyboard goes back to the day whose card it closed, and to the dish whose recipe it closed", async () => {
	await openAt("/plan?view=calendar", 1440)
	const day = days.nth(0)
	;(day.element() as HTMLElement).focus()
	await userEvent.keyboard("{Enter}")
	const dish = () => card()?.querySelector("a[href*='/recipes/']") as HTMLElement
	await expect.poll(dish).toBeTruthy()
	dish().focus()
	await userEvent.keyboard("{Enter}")
	await expect.poll(recipe).not.toBeNull()
	await expect.poll(() => recipe()?.contains(focused())).toBe(true)
	await userEvent.keyboard("{Escape}")
	await expect.poll(recipe).toBeNull()
	expect(focused()).toBe(dish())
	card()?.querySelector<HTMLElement>("[aria-label=Close]")?.focus()
	await userEvent.keyboard("{Enter}")
	await expect.element(day).toHaveFocus()
})

test("a day's card says who can't have the dish on it", async () => {
	await openAt("/plan?view=calendar", 1440)
	const clash = page
		.getByRole("table")
		.getByRole("button", { name: /Chicken satay skewers, suggested/ })
	if (!clash.elements().length) await page.getByRole("button", { name: "The month after" }).click()
	await clash.click()
	await expect.poll(() => card()?.textContent).toMatch(/Mia: peanut/)
})

test("Add a recipe keeps its link under a recipe and under Ask, and the focus finds its way back", async () => {
	const { at } = await openAt("/library", 1440)
	const plus = page.getByRole("button", { name: "Add or ask" })
	await plus.click()
	await page.getByRole("dialog").getByRole("button", { name: "Add a recipe" }).click()
	const link = page.getByRole("textbox", { name: "Paste a link" })
	await expect.element(link).toHaveFocus()
	await userEvent.fill(link, "https://example.com/pho")

	const dish = page.getByRole("main").getByRole("link").first()
	await dish.click()
	await expect.poll(recipe).not.toBeNull()
	await userEvent.keyboard("{Escape}")
	await expect.poll(recipe).toBeNull()
	expect(at()).toBe("/library?sheet=import")
	await expect.element(link).toHaveValue("https://example.com/pho")

	const ask = page
		.getByRole("complementary", { name: "Add a recipe" })
		.getByRole("button", { name: "Ask Buna" })
	const panel = page.getByRole("complementary", { name: "Ask Buna" })
	// The second time the conversation is there at once, and its field has the focus before the panel looks.
	for (const _ of ["first", "again"]) {
		await ask.click()
		await expect.poll(at).toBe("/library?sheet=import&ask=1")
		await expect.element(panel.getByRole("textbox")).toHaveFocus()
		await userEvent.keyboard("{Escape}")
		await expect.element(ask).toHaveFocus()
	}
	await expect.element(link).toHaveValue("https://example.com/pho")

	await userEvent.keyboard("{Escape}")
	await expect.poll(at).toBe("/library")
	await expect.element(plus).toHaveFocus()
})
