// A recipe beside its list on the desktop: the list stays, one card stands at the right, and every way
// out leads back to the list as it was. (Which card a phone opens is keeps-your-place's.)
import "@/design-system/styles/app.css"
import { createMemoryHistory } from "@tanstack/react-router"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { cleanup, render } from "vitest-browser-react"
import type { Scene } from "@/backend/fake/demo"
import { DemoApp } from "../../fixtures/household/demo-world"
import { milliseconds } from "./beside-motion"

// Turning the window breaks off a phone's slide, and so does taking the app away under it: an error in
// the log. One still running ends first; then the app goes, or its open recipe would become a phone's
// page as the window turns, and slide in.
afterEach(async () => {
	await expect.poll(() => document.documentElement.matches(":active-view-transition")).toBe(false)
	await cleanup()
	await page.viewport(414, 896)
})

const WIDE: [number, number] = [1440, 900]
const NARROW: [number, number] = [1000, 760]

async function openAt(path: string, [width, height]: [number, number], scene: Scene = "full") {
	await page.viewport(width, height)
	const history = createMemoryHistory({ initialEntries: [path] })
	await render(<DemoApp path={path} history={history} scene={scene} />)
	return {
		at: () => history.location.href,
		back: () => history.back(),
		index: () => history.location.state.__TSR_index,
	}
}

const find = (selector: string) => document.querySelector<HTMLElement>(selector)
const cards = () => [
	...document.querySelectorAll<HTMLElement>(
		'#main a[href^="/recipes/"]:not([href*="/cook"], [inert] *)',
	),
]
const detail = () => find("[data-slot=detail]:not([data-leaving])")
/** The part of the recipe's card that scrolls, which the focus goes into. */
const scrolls = () => detail()?.firstElementChild as HTMLElement
const place = () => find("[data-slot=beside]")?.dataset.open
const heading = () => detail()?.querySelector("h1")?.textContent
const pageCard = () => find(".page-card") as HTMLElement
const close = page.getByRole("button", { name: "Close", exact: true })

async function library(size: [number, number], scene?: Scene) {
	const app = await openAt("/library", size, scene)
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

const pressEscape = () => userEvent.keyboard("{Escape}")

test("Escape closes the recipe wherever the focus is, and leaves it on the last one opened", async () => {
	const { at } = await library(WIDE)
	await press(cards()[1])
	await press(cards()[2])
	scrolls().focus()
	await pressEscape()
	await expect.poll(at).toBe("/library")
	expect(document.activeElement).toBe(cards()[2])
	await settled()
	await press(cards()[1])
	;(document.activeElement as HTMLElement).blur()
	await pressEscape()
	await expect.poll(at).toBe("/library")
})

test("a menu open over either card takes the Escape for itself", async () => {
	const { at } = await library(WIDE)
	await press(cards()[1])
	const beside = at()
	const menu = page.getByRole("menu")
	for (const where of ["[data-slot=detail]", "#main [data-cards]"]) {
		await userEvent.click(find(`${where} [aria-label^="Recipe actions"]`) as HTMLElement)
		await expect.element(menu).toBeVisible()
		await pressEscape()
		await expect.element(menu).not.toBeInTheDocument()
		expect(at()).toBe(beside)
	}
	await pressEscape()
	await expect.poll(at).toBe("/library")
})

test("a key that opens a recipe goes into it, and hears its name", async () => {
	await library(WIDE)
	const [, card] = cards()
	await userEvent.tab()
	card?.focus()
	await userEvent.keyboard("{Enter}")
	await expect.poll(place).toBe("")
	expect(document.activeElement).toBe(scrolls())
	expect(card?.textContent).toContain(document.activeElement?.getAttribute("aria-label"))
})

test("a change of mind on the way turns everything round from where it is", async () => {
	const { at } = await library(WIDE)
	const card = cards()[2] as HTMLElement
	const right = () => card.getBoundingClientRect().right
	const rest = right()
	card.click()
	await expect.poll(place).toBe("")
	await new Promise((resolve) => setTimeout(resolve, 70))
	const seen: number[] = [right()]
	await new Promise<void>((resolve) => {
		const step = () => {
			seen.push(right())
			if (seen.length < 40) requestAnimationFrame(step)
			else resolve()
		}
		window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
		requestAnimationFrame(step)
	})
	await expect.poll(at).toBe("/library")
	await settled()
	expect(right()).toBeCloseTo(rest, 0)
	// It may still go on for a frame or two; it never leaps.
	const steps = seen.slice(1).map((x, i) => Math.abs(x - (seen[i] as number)))
	expect(Math.min(...seen)).toBeGreaterThan(rest - 500)
	expect(Math.max(...steps), steps.map(Math.round).join(" ")).toBeLessThan(160)
	expect(find("[data-slot=detail]")).toBeNull()
	expect(place()).toBeUndefined()
})

test("reading on is one step, × takes it back, and Back leaves the list where it stands", async () => {
	const { at, back, index } = await library(WIDE, "many")
	const start = index()
	await press(cards()[1])
	await press(cards()[2])
	expect(index()).toBe(start + 1)
	await close.click()
	await expect.poll(at).toBe("/library")
	expect(index()).toBe(start)
	await settled()

	// The browser holds on to what is in view as the columns change: the same place for both ways out.
	const main = find("#main") as HTMLElement
	const leave = async (go: () => unknown) => {
		main.scrollTo(0, 0)
		await press(cards()[1])
		main.scrollTo(0, 900)
		await new Promise((resolve) => setTimeout(resolve, 100))
		await go()
		await expect.poll(at).toBe("/library")
		await settled()
		await new Promise((resolve) => setTimeout(resolve, 200))
		return Math.round(main.scrollTop)
	}
	const closed = await leave(() => close.click())
	expect(closed).toBeGreaterThan(200)
	expect(await leave(back)).toBe(closed)
})

test("the slide keeps its length however the build writes it", () => {
	expect(milliseconds("350ms")).toBe(350)
	expect(milliseconds(" .35s")).toBe(350)
})

test("on its way out the recipe keeps its buttons: the page's header passes under it", async () => {
	await openAt("/plan", WIDE)
	await expect.poll(() => cards().length).toBeGreaterThan(3)
	await press(cards()[1])
	await expect.poll(() => detail()?.getAnimations().length).toBe(0)
	const button = detail()?.querySelector<HTMLElement>("[aria-label=Close]") as HTMLElement
	button.click()
	const slides = () => find("[data-leaving]")?.getAnimations() ?? []
	await expect.poll(() => slides().length).toBe(1)
	for (const slide of slides()) {
		slide.pause()
		slide.currentTime = 0
	}
	// A card on its way out is inert, which hides it from the lookup too.
	;(find("[data-leaving]") as HTMLElement).inert = false
	const { left, top, width, height } = button.getBoundingClientRect()
	const [over] = document.elementsFromPoint(left + width / 2, top + height / 2)
	expect(find("[data-leaving]")?.contains(over ?? null)).toBe(true)
	for (const slide of slides()) slide.finish()
	await settled()
})

test("the Library's old page keeps its columns while it fades", async () => {
	await library(WIDE)
	await press(cards()[1])
	const columns = (grid: Element | null) =>
		grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 0
	const open = columns(find("#main [data-cards]:not([inert] *)"))
	const faded: number[] = []
	const watch = new MutationObserver(() => {
		const old = find("[data-old-page] [data-cards]")
		if (old) faded.push(columns(old))
	})
	watch.observe(document.body, { childList: true, subtree: true })
	await close.click()
	await settled()
	watch.disconnect()
	expect(open).toBe(3)
	expect(faded[0]).toBe(3)
})

test("the Library is never empty between its two widths", async () => {
	await library(WIDE)
	const seen: number[] = []
	let on = true
	const step = () => {
		const old = find("[data-old-page]")
		// What stands under a fading picture is there in full, from its first frame.
		if (old)
			for (const card of document.querySelectorAll("#main [data-cards]:not([inert] *) > li"))
				seen.push(Number(getComputedStyle(card).opacity))
		if (on) requestAnimationFrame(step)
	}
	step()
	await press(cards()[1])
	await close.click()
	await settled()
	on = false
	expect(seen.length).toBeGreaterThan(0)
	expect(Math.min(...seen)).toBe(1)
})

test("a phone turned upright has the open recipe as a page", async () => {
	const { at } = await library([844, 390])
	await press(cards()[1])
	await page.viewport(390, 844)
	await expect.poll(at).toMatch(/^\/recipes\//)
	expect(document.documentElement.scrollWidth).toBe(390)
	await page.getByRole("link", { name: "Back to Library" }).click()
	await expect.poll(at).toBe("/library")
	await expect.poll(() => cards().length).toBeGreaterThan(6)
})

test("the right side holds one card: Ask comes over the recipe, a recipe takes Ask's place", async () => {
	const { at } = await library(WIDE)
	await press(cards()[1])
	await userEvent.keyboard("a")
	const ask = () => find("[data-shell=ask-panel]:not([data-away])")
	await expect.poll(ask).not.toBeNull()
	const box = (node?: HTMLElement | null) => {
		const { left, right } = node?.getBoundingClientRect() ?? {}
		return [left, right]
	}
	await expect
		.poll(() =>
			box(ask()).map((x, i) => Math.round(x as number) - Math.round(box(detail())[i] as number)),
		)
		.toEqual([0, 0])
	// Covered, the recipe is out of reach, and Escape is Ask's, also from the list.
	await expect.poll(() => getComputedStyle(detail() as HTMLElement).visibility).toBe("hidden")
	cards()[1]?.focus()
	await pressEscape()
	await expect.poll(ask).toBeNull()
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
	await page.getByRole("button", { name: "Put it down for a moment" }).click()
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
	await pressEscape()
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
