// What the still lifes promise: each moves once and ends at rest, a photo that can't load leaves the
// glyph, and the words around them never move.
import "../styles/app.css"
import { Activity } from "react"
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
	const screen = await render(<EmptyState art="canisters" title="Nothing cooked yet" />)
	const title = page.getByText("Nothing cooked yet")
	await expect.element(title).toBeVisible()
	const before = title.element().getBoundingClientRect().top
	await expect.poll(() => layers(screen.container).map(opacity)).toEqual(["1", "1", "1"])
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
	await render(<StillLife name="toast" fallback={<span>glyph</span>} />)
	await vi.advanceTimersByTimeAsync(5000)
	vi.useRealTimers()
	await expect.element(page.getByText("glyph")).toBeInTheDocument()
})

const playing = (root: Element) =>
	root.getAnimations({ subtree: true }).filter((one) => !(one instanceof CSSTransition))
const place = (root: Element, sprite: string) =>
	root.querySelector(`[data-sprite=${sprite}]`)?.getBoundingClientRect() as DOMRect
const finish = (root: Element) => {
	for (const one of playing(root)) one.finish()
}

test("food acts its state out once, and stands where it ended from then on", async () => {
	const first = await render(<StillLife name="avocado" />)
	await expect.poll(() => playing(first.container).length).toBeGreaterThan(0)
	const start = place(first.container, "stone").x
	finish(first.container)
	await expect.poll(() => playing(first.container)).toHaveLength(0)
	const end = place(first.container, "stone").x
	expect(end).toBeGreaterThan(start + 50)
	await first.unmount()
	const second = await render(<StillLife name="avocado" />)
	const scene = second.container.querySelector("[data-still-life=avocado]") as Element
	expect(opacity(scene)).toBe("1")
	expect(playing(second.container)).toHaveLength(0)
	expect(place(second.container, "stone").x).toBeCloseTo(end, 0)
})

test("a room that is hidden and shown again finds its scene at rest, not starting over", async () => {
	const room = (mode: "visible" | "hidden") => (
		<Activity mode={mode}>
			<StillLife name="gingerbread" replay />
		</Activity>
	)
	const screen = await render(room("visible"))
	await expect.poll(() => playing(screen.container).length).toBeGreaterThan(0)
	await expect.poll(() => Number(playing(screen.container)[0]?.currentTime)).toBeGreaterThan(0)
	await screen.rerender(room("hidden"))
	await screen.rerender(room("visible"))
	await new Promise((resolve) => requestAnimationFrame(resolve))
	expect(playing(screen.container)).toHaveLength(0)
})

test("the words stay put under a scene, before, while and after it plays", async () => {
	const screen = await render(<EmptyState art="pancakes" title="Bring a recipe you love" />)
	const top = () => page.getByText("Bring a recipe you love").element().getBoundingClientRect().top
	const before = top()
	await expect.poll(() => playing(screen.container).length).toBeGreaterThan(0)
	expect(top()).toBe(before)
	finish(screen.container)
	expect(top()).toBe(before)
})

test("a kernel trembles only while its import is being read", async () => {
	const screen = await render(<StillLife name="heatingKernel" working={false} />)
	const scene = () => screen.container.querySelector("[data-still-life]") as Element
	await expect.poll(() => opacity(scene())).toBe("1")
	expect(playing(screen.container)).toHaveLength(0)
	await screen.rerender(<StillLife name="heatingKernel" />)
	await expect.poll(() => playing(screen.container).length).toBe(2)
	for (const one of playing(screen.container))
		expect(one.effect?.getTiming().iterations).toBe(Number.POSITIVE_INFINITY)
	await screen.rerender(<StillLife name="heatingKernel" working={false} />)
	await expect.poll(() => playing(screen.container)).toHaveLength(0)
})

test("with reduced motion a scene shows how it ends, and nothing plays", async () => {
	const { matchMedia } = window
	vi.spyOn(window, "matchMedia").mockImplementation((query) =>
		query.includes("prefers-reduced-motion")
			? matchMedia.call(window, "all")
			: matchMedia.call(window, query),
	)
	const { container } = await render(<StillLife name="egg" replay />)
	const scene = () => container.querySelector("[data-still-life=egg]") as Element
	await expect.poll(() => opacity(scene())).toBe("1")
	expect(playing(container)).toHaveLength(0)
	expect(opacity(container.querySelector("[data-sprite=whole]") as Element)).toBe("1")
	expect(opacity(container.querySelector("[data-sprite=fried]") as Element)).toBe("0")
})

test("another picture in the same place loads and settles on its own", async () => {
	const decode = vi.spyOn(HTMLImageElement.prototype, "decode")
	decode.mockRejectedValue(new Error("gone"))
	const screen = await render(<StillLife name="bread" />)
	await expect.poll(() => layers(screen.container)).toHaveLength(0)
	decode.mockRestore()
	await screen.rerender(<StillLife name="toast" />)
	await expect.poll(() => layers(screen.container).map(opacity)).toContain("1")
})
