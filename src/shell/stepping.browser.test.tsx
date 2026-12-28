// A recipe's address on the desktop opens it beside its list, and the arrows go through the list.
import "@/design-system/styles/app.css"
import { createMemoryHistory } from "@tanstack/react-router"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { cleanup, render } from "vitest-browser-react"
import type { Scene } from "@/backend/fake/demo"
import { DemoApp } from "../../fixtures/household/demo-world"

// First the slide, then the app, then the window (beside.browser.test.tsx says why).
afterEach(async () => {
	await expect.poll(() => document.documentElement.matches(":active-view-transition")).toBe(false)
	await cleanup()
	await page.viewport(414, 896)
})

async function openAt(path: string, scene: Scene = "full", size: [number, number] = [1440, 900]) {
	await page.viewport(...size)
	const history = createMemoryHistory({ initialEntries: [path] })
	await render(<DemoApp path={path} history={history} scene={scene} />)
	return {
		at: () => history.location.href,
		go: (to: string) => history.push(to),
		back: () => history.back(),
		index: () => history.location.state.__TSR_index,
	}
}

const recipes = () => [
	...document.querySelectorAll<HTMLElement>("#main [data-opens-beside]:not([inert] *)"),
]
const detail = () => document.querySelector<HTMLElement>("[data-slot=detail]:not([data-leaving])")
const current = () => recipes().findIndex((recipe) => recipe.ariaCurrent === "true")
const idOf = (nth: number) => recipes()[nth]?.getAttribute("href")?.split("/")[2] ?? "?"
/** Where Everything starts: the same recipe may stand in a row above it. */
const grid = () => recipes().findIndex((recipe) => recipe.closest("[data-cards]"))
const press = (key: string) => userEvent.keyboard(`{${key}}`)

async function reading(nth: number, scene?: Scene) {
	const app = await openAt("/library", scene)
	await expect.poll(() => recipes().length).toBeGreaterThan(6)
	await userEvent.click(recipes()[nth] as HTMLElement)
	await expect.poll(current).toBe(nth)
	return app
}

test("a recipe's own address opens it beside the Library, and × leaves the Library", async () => {
	await openAt("/library")
	await expect.poll(() => recipes().length).toBeGreaterThan(6)
	const third = grid() + 2
	const id = idOf(third)
	await cleanup()
	const { at, index } = await openAt(`/recipes/${id}?servings=6`)
	await expect.poll(at).toMatch(new RegExp(`^/library\\?read=${id}&servings=6$`))
	await expect.poll(current).toBe(third)
	expect(detail()?.getAnimations()).toHaveLength(0)
	expect(index()).toBe(0)
	await page.getByRole("button", { name: "Close", exact: true }).click()
	await expect.poll(at).toBe("/library")
})

test("a planned meal's address opens it beside the Plan", async () => {
	await openAt("/plan")
	await expect.poll(() => recipes().length).toBeGreaterThan(2)
	const href = recipes()[1]?.getAttribute("href") as string
	expect(href).toContain("slot=")
	await cleanup()
	const { at } = await openAt(href)
	await expect.poll(at).toMatch(/^\/plan\?read=/)
	await expect.poll(current).toBe(1)
	expect(detail()?.querySelector("h1")?.textContent).toBeTruthy()
})

test("a phone has the recipe as its own page", async () => {
	const { at } = await openAt("/recipes/lentil-curry", "full", [390, 844])
	await expect.element(page.getByRole("link", { name: "Back to Library" })).toBeInTheDocument()
	expect(at()).toBe("/recipes/lentil-curry")
})

test("the arrows go through the grid, and the focus stays in it", async () => {
	const { at, index } = await reading(1)
	const start = index()
	await press("ArrowRight")
	await expect.poll(current).toBe(2)
	expect(document.activeElement).toBe(recipes()[2])
	expect(at()).toContain(`read=${idOf(2)}`)
	await press("ArrowLeft")
	await expect.poll(current).toBe(1)
	// Nothing is above the first row; Down goes from row to row, as far along each, and into the grid.
	await press("ArrowUp")
	expect(current()).toBe(1)
	const rows = [...document.querySelectorAll("#main [data-row]:not([inert] *)")]
	expect(rows.length).toBeGreaterThan(1)
	for (const next of [...rows.slice(1), document.querySelector("#main [data-cards]")]) {
		await press("ArrowDown")
		const second = next?.querySelectorAll("[data-opens-beside]")[1]
		await expect.poll(() => recipes()[current()]).toBe(second)
	}
	// Beside a recipe the grid has three columns.
	const second = grid() + 1
	await press("ArrowDown")
	await expect.poll(current).toBe(second + 3)
	await press("ArrowUp")
	await expect.poll(current).toBe(second)
	await press("ArrowUp")
	await expect
		.poll(() => recipes()[current()])
		.toBe(rows.at(-1)?.querySelectorAll("[data-opens-beside]")[1])
	expect(index()).toBe(start)
	const closed = recipes()[current()]
	await press("Escape")
	await expect.poll(at).toBe("/library")
	expect(document.activeElement).toBe(closed)
	// With nothing open beside it the list keeps still.
	await press("ArrowRight")
	expect(at()).toBe("/library")
})

test("in the recipe Up and Down scroll it, Left and Right go on", async () => {
	await reading(1)
	const scroller = detail()?.firstElementChild as HTMLElement
	scroller.focus()
	await press("ArrowDown")
	await expect.poll(() => scroller.scrollTop).toBeGreaterThan(0)
	expect(current()).toBe(1)
	await press("ArrowRight")
	await expect.poll(current).toBe(2)
	await expect.poll(() => detail()?.contains(document.activeElement)).toBe(true)
})

test("a field, a menu and Ask keep their arrows", async () => {
	const { at } = await reading(1)
	const before = at()
	await userEvent.click(
		document.querySelector('#main [data-cards] [aria-label^="Recipe actions"]') as HTMLElement,
	)
	await expect.element(page.getByRole("menu")).toBeVisible()
	await press("ArrowDown")
	await press("Escape")
	expect(at()).toBe(before)
	const search = page.getByRole("searchbox").first()
	await search.click()
	await press("ArrowRight")
	await press("ArrowDown")
	expect(at()).toBe(before)
	const filters = page.getByRole("button", { name: /^Filter/ }).first()
	;(filters.element() as HTMLElement).focus()
	await press("ArrowRight")
	expect(at()).toBe(before)
	expect(document.activeElement).toBe(filters.element())
	;(document.activeElement as HTMLElement).blur()
	await press("a")
	await expect.poll(at).toContain("ask=1")
	const asking = at()
	;(document.activeElement as HTMLElement).blur()
	await press("ArrowRight")
	expect(at()).toBe(asking)
})

test("in the Plan the arrows go from meal to meal and bring them into view", async () => {
	await openAt("/plan", "full", [1440, 500])
	await expect.poll(() => recipes().length).toBeGreaterThan(4)
	await userEvent.click(recipes()[0] as HTMLElement)
	await expect.poll(current).toBe(0)
	for (const nth of [1, 2, 3, 4]) {
		await press("ArrowDown")
		await expect.poll(current).toBe(nth)
	}
	const { top, bottom } = (recipes()[4] as HTMLElement).getBoundingClientRect()
	const main = document.querySelector("#main")?.getBoundingClientRect() as DOMRect
	expect(top).toBeGreaterThan(main.top + 40)
	expect(bottom).toBeLessThan(main.bottom)
})

test("opened by its address a recipe has its name, and closing it gives the focus to its card", async () => {
	const { at } = await openAt("/recipes/lentil-curry")
	await expect.poll(() => detail()?.querySelector("section")?.ariaLabel).toBe("Lentil curry")
	await expect.poll(current).toBeGreaterThanOrEqual(0)
	const card = recipes()[current()]
	await press("Escape")
	await expect.poll(at).toBe("/library")
	await expect.poll(() => document.activeElement).toBe(card)
})

test("a meal's address keeps to the recipe it names once the meal has another, or is gone", async () => {
	await openAt("/plan")
	await expect.poll(() => recipes().length).toBeGreaterThan(2)
	const slot = new URL(recipes()[0]?.getAttribute("href") ?? "", "http://x").searchParams.get(
		"slot",
	)
	const title = recipes()[0]?.textContent
	expect(title).not.toContain("Lentil curry")
	for (const meal of [slot, "gone"]) {
		await cleanup()
		await openAt(`/recipes/lentil-curry?slot=${meal}`)
		await expect.poll(() => detail()?.querySelector("article h1")?.textContent).toBe("Lentil curry")
	}
})

test("an address that can't be read leaves the app standing", async () => {
	await openAt("/recipes/50%")
	await expect.element(page.getByText("Go to Plan")).toBeVisible()
})

test("a phone turned on its side keeps the recipe's page, and coming Back to it finds the list", async () => {
	const { at, go, back } = await openAt("/recipes/lentil-curry", "full", [390, 844])
	await expect.element(page.getByRole("region", { name: "Ingredients" })).toBeInTheDocument()
	await page.viewport(844, 390)
	await expect.poll(() => document.querySelector("[data-shell=desktop]")).not.toBeNull()
	expect(at()).toBe("/recipes/lentil-curry")
	go("/shopping")
	await expect.element(page.getByRole("tab", { name: "Pantry" })).toBeInTheDocument()
	back()
	await expect.poll(at).toBe("/library?read=lentil-curry")
})

test("a Cook opened from the Plan goes back to the Plan itself and leaves no empty step", async () => {
	const { at, index } = await openAt("/plan")
	const options = page.getByRole("button", { name: /^Meal options, / })
	await expect.element(options.first()).toBeInTheDocument()
	const cook = page.getByRole("dialog").getByText("Start cooking")
	// Only a meal of tonight, or a past one nobody marked, offers it.
	for (const meal of options.elements()) {
		await userEvent.click(meal)
		await expect.element(page.getByRole("dialog")).toBeVisible()
		if (cook.elements().length) break
		await press("Escape")
		await expect.poll(() => page.getByRole("dialog").elements().length).toBe(0)
	}
	const before = index()
	await cook.click()
	await expect.poll(at).toMatch(/\/cook/)
	await page.getByRole("button", { name: "Put it down for a moment" }).click()
	await expect.poll(at).toBe("/plan")
	expect(index()).toBeLessThanOrEqual(before)
})
