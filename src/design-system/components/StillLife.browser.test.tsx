// What the still lifes promise: they settle once per picture, a photo that can't load leaves the
// glyph, and the words around them never move.
import "../styles/app.css"
import { afterEach, expect, test, vi } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { EmptyState } from "./EmptyState"
import { StillLife } from "./StillLife"

afterEach(() => void vi.restoreAllMocks())

const layers = (root: Element) => [...root.querySelectorAll<HTMLImageElement>("img")]
const opacity = (image: Element | undefined) => getComputedStyle(image as Element).opacity

test("settles the first time and stands still the next", async () => {
	const first = await render(<StillLife name="bag" />)
	expect(opacity(layers(first.container)[0])).toBe("0")
	await expect.poll(() => layers(first.container).map(opacity)).toEqual(["1", "1"])
	await first.unmount()
	const second = await render(<StillLife name="bag" />)
	expect(layers(second.container).map(opacity)).toEqual(["1", "1"])
})

test("the words are there at once and don't shift when the picture arrives", async () => {
	const screen = await render(<EmptyState art="pan" title="Nothing cooked yet" />)
	const title = page.getByText("Nothing cooked yet")
	await expect.element(title).toBeVisible()
	const before = title.element().getBoundingClientRect().top
	await expect.poll(() => layers(screen.container).map(opacity)).toEqual(["1", "1"])
	expect(title.element().getBoundingClientRect().top).toBe(before)
})

test("a photo that can't load leaves the fallback", async () => {
	vi.spyOn(HTMLImageElement.prototype, "decode").mockRejectedValue(new Error("gone"))
	await render(<StillLife name="toast" fallback={<span>glyph</span>} />)
	await expect.element(page.getByText("glyph")).toBeVisible()
})
