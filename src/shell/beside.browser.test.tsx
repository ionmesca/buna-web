// A recipe beside its list on the desktop: the list stays, one card stands at the right, and every way
// out leads back to the list as it was. (Which card a phone opens is keeps-your-place's.)
import "@/design-system/styles/app.css"
import { createMemoryHistory } from "@tanstack/react-router"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { DemoApp } from "../../fixtures/household/demo-world"

afterEach(() => page.viewport(414, 896))

const WIDE: [number, number] = [1440, 900]
const NARROW: [number, number] = [1000, 760]

async function openAt(path: string, [width, height]: [number, number]) {
	await page.viewport(width, height)
	const history = createMemoryHistory({ initialEntries: [path] })
	await render(<DemoApp path={path} history={history} scene="full" />)
	return { at: () => history.location.href, back: () => history.back() }
}

const find = (selector: string) => document.querySelector<HTMLElement>(selector)
const cards = () => [
	...document.querySelectorAll<HTMLElement>('#main a[href^="/recipes/"]:not([inert] *)'),
]
const detail = () => find("[data-slot=detail]:not([data-leaving])")
const place = () => find("[data-slot=beside]")?.dataset.open
const heading = () => detail()?.querySelector("h1")?.textContent
const pageCard = () => find(".page-card") as HTMLElement
const close = page.getByRole("button", { name: "Close", exact: true })

async function library(size: [number, number]) {
	const app = await openAt("/library", size)
	await expect.poll(() => cards().length).toBeGreaterThan(6)
	return app
}
/** Once nothing is on its way. */
async function settled() {
	await expect.poll(() => find("[data-moving], [data-leaving], [data-old-page]")).toBeNull()
}
async function press(card: HTMLElement | undefined) {
	await userEvent.click(card as HTMLElement)
	await expect.poll(place).toBe("")
	await settled()
}

test("a recipe opens beside the Library, another takes its place, and × gives the page back", async () => {
	const { at } = await library(WIDE)
	const [, first, second] = cards()
	const { top } = (first as HTMLElement).getBoundingClientRect()
	const wide = pageCard().offsetWidth
	await press(first)
	expect(at()).toMatch(/^\/library\?read=/)
	expect(pageCard().offsetWidth).toBeLessThan(wide)
	expect(first?.textContent).toContain(heading())
	expect(first?.getAttribute("aria-current")).toBe("true")
	// The pressed card is where the hand is, whatever column it is in now.
	expect(Math.abs((first?.getBoundingClientRect().top ?? 0) - top)).toBeLessThan(2)

	await press(second)
	await expect.poll(() => second?.textContent?.includes(heading() ?? "?")).toBe(true)
	expect(document.querySelectorAll("[data-slot=detail]")).toHaveLength(1)

	await close.click()
	await expect.poll(at).toBe("/library")
	await settled()
	expect(find("[data-slot=detail]")).toBeNull()
	expect(pageCard().offsetWidth).toBe(wide)
})

test("Escape closes the recipe, from its card and from the list", async () => {
	const { at } = await library(WIDE)
	await press(cards()[1])
	await userEvent.keyboard("{Escape}")
	await expect.poll(at).toBe("/library")
	await settled()
	await press(cards()[1])
	detail()?.focus()
	await userEvent.keyboard("{Escape}")
	await expect.poll(at).toBe("/library")
	expect(document.activeElement).toBe(cards()[1])
})

test("a change of mind on the way leaves nothing behind", async () => {
	const { at } = await library(WIDE)
	for (let round = 0; round < 3; round++) {
		await userEvent.click(cards()[1] as HTMLElement)
		await expect.poll(place).toBe("")
		await userEvent.keyboard("{Escape}")
	}
	await expect.poll(at).toBe("/library")
	await settled()
	expect(find("[data-slot=detail]")).toBeNull()
	expect(place()).toBeUndefined()
})

test("the right side holds one card: Ask comes over the recipe, a recipe takes Ask's place", async () => {
	const { at } = await library(WIDE)
	await press(cards()[1])
	await userEvent.keyboard("a")
	const ask = () => find("[data-shell=ask-panel]:not([data-away])")
	await expect.poll(ask).not.toBeNull()
	const under = detail()?.getBoundingClientRect()
	await expect.poll(() => ask()?.getBoundingClientRect().left).toBe(under?.left)
	expect(ask()?.getBoundingClientRect().width).toBe(under?.width)
	await userEvent.keyboard("{Escape}")
	await expect.poll(at).toMatch(/^\/library\?read=[^&]+$/)

	await userEvent.keyboard("a")
	await expect.poll(at).toContain("ask=1")
	await userEvent.click(cards()[2] as HTMLElement)
	await expect.poll(at).toMatch(/^\/library\?read=[^&]+$/)
	await expect.poll(ask).toBeNull()
})

test("Cook leads back to the recipe beside its list", async () => {
	const { at } = await library(WIDE)
	await press(cards()[1])
	const beside = at()
	await userEvent.keyboard("c")
	await expect.poll(at).toMatch(/\/cook/)
	await page.getByRole("button", { name: /Close/ }).first().click()
	await expect.poll(at).toBe(beside)
	await expect.poll(detail).not.toBeNull()
})

test("a room left with a recipe open has it there on the way back, without a slide", async () => {
	const { at, back } = await library(WIDE)
	await press(cards()[1])
	const beside = at()
	await page
		.getByRole("link", { name: /^Shopping/ })
		.first()
		.click()
	await expect.poll(at).toBe("/shopping")
	await expect.poll(place).toBeUndefined()
	expect(detail()?.checkVisibility()).toBe(false)
	back()
	await expect.poll(at).toBe(beside)
	await expect.poll(() => detail()?.checkVisibility()).toBe(true)
	expect(detail()?.getAnimations()).toHaveLength(0)
	expect(place()).toBe("")
})

test("in a narrow window the recipe covers the page, and the focus goes along and comes back", async () => {
	const { at } = await library(NARROW)
	const [, card] = cards()
	card?.focus()
	await press(card)
	expect(detail()?.offsetWidth).toBe(pageCard().offsetWidth)
	expect(detail()?.contains(document.activeElement)).toBe(true)
	await expect.poll(() => getComputedStyle(pageCard()).visibility).toBe("hidden")
	await userEvent.keyboard("{Escape}")
	await expect.poll(at).toBe("/library")
	await settled()
	expect(getComputedStyle(pageCard()).visibility).toBe("visible")
	expect(document.activeElement).toBe(card)
})

test("the Plan's rows keep their places and one readable width", async () => {
	await openAt("/plan", [1800, 900])
	const row = page.getByText("Fish tacos").first()
	await expect.element(row).toBeVisible()
	const before = row.element().getBoundingClientRect()
	const band = () => find("#main h2")?.parentElement?.getBoundingClientRect().width ?? 0
	expect(band()).toBeLessThanOrEqual(720)
	await userEvent.click(row)
	await expect.poll(place).toBe("")
	await settled()
	const after = row.element().getBoundingClientRect()
	expect([after.left, after.top]).toEqual([before.left, before.top])
})
