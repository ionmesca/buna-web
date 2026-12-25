// What the still lifes promise: they settle once per picture, a photo that can't load leaves the
// glyph, and the words around them never move.
import "../styles/app.css"
import { afterEach, expect, test, vi } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { WEB_DURATIONS } from "../tokens/web-scale"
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
	const screen = await render(<EmptyState art="skillet" title="Nothing cooked yet" />)
	const title = page.getByText("Nothing cooked yet")
	await expect.element(title).toBeVisible()
	const before = title.element().getBoundingClientRect().top
	await expect.poll(() => layers(screen.container).map(opacity)).toEqual(["1", "1"])
	expect(title.element().getBoundingClientRect().top).toBe(before)
})

test("photos that can't load leave the glyph, and nothing moves", async () => {
	vi.spyOn(HTMLImageElement.prototype, "decode").mockRejectedValue(new Error("gone"))
	const screen = await render(<EmptyState art="toast" title="Couldn't load your list" />)
	const title = page.getByText("Couldn't load your list")
	const before = title.element().getBoundingClientRect().top
	await expect.poll(() => screen.container.querySelectorAll("svg, [data-icon]").length).toBe(1)
	expect(layers(screen.container)).toHaveLength(0)
	expect(title.element().getBoundingClientRect().top).toBe(before)
})

test("photos that never arrive leave the fallback too", async () => {
	vi.useFakeTimers()
	vi.spyOn(HTMLImageElement.prototype, "decode").mockReturnValue(new Promise(() => {}))
	await render(<StillLife name="notepad" fallback={<span>glyph</span>} />)
	await vi.advanceTimersByTimeAsync(5000)
	vi.useRealTimers()
	await expect.element(page.getByText("glyph")).toBeInTheDocument()
})

const steam = (root: Element) => root.getAnimations({ subtree: true }).filter(isLoop)

test("the kettle settles, and its steam goes on in two wisps out of step", async () => {
	const { container } = await render(<StillLife name="kettle" replay />)
	await expect.poll(() => steam(container).length).toBe(2)
	const [first = 0, second = 0] = steam(container).map((wisp) =>
		Number(wisp.effect?.getTiming().delay),
	)
	expect(first).toBeGreaterThanOrEqual(0)
	expect(second - first).toBeCloseTo(WEB_DURATIONS.steam / 2, 0)
})

test("a kettle that waits for its turn has no steam until it gets it", async () => {
	const screen = await render(<StillLife name="kettle" steaming={false} replay />)
	await expect.poll(() => layers(screen.container).map(opacity)).toEqual(["1"])
	expect(steam(screen.container)).toHaveLength(0)
	await screen.rerender(<StillLife name="kettle" replay />)
	await expect.poll(() => steam(screen.container).length).toBe(2)
})

test("every picture ends at rest: in place, at its own size", async () => {
	const screen = await render(<StillLife name="seedling" replay />)
	const sprout = () => getComputedStyle(layers(screen.container)[1] as Element)
	expect(sprout().scale).toBe("0.4 0.3")
	await expect.poll(() => sprout().scale).toBe("1")
	expect(sprout().translate).toMatch(/^(none|0(px|%)?( 0(px|%)?)?)$/)
	expect(sprout().rotate).toBe("0deg")
})

const isLoop = (animation: Animation) => animation.effect?.getTiming().iterations === Infinity

test("another picture in the same place loads and settles on its own", async () => {
	const decode = vi.spyOn(HTMLImageElement.prototype, "decode")
	decode.mockRejectedValue(new Error("gone"))
	const screen = await render(<StillLife name="kettle" />)
	await expect.poll(() => layers(screen.container)).toHaveLength(0)
	decode.mockRestore()
	await screen.rerender(<StillLife name="toast" />)
	await expect.poll(() => layers(screen.container).map(opacity)).toContain("1")
})
