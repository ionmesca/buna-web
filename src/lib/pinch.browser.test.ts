import { afterEach, expect, test, vi } from "vitest"
import { pinched } from "./pinch"

const view = window.visualViewport as VisualViewport
/** What Safari says: how much of the page is on screen, and at what scale. */
function says({ width = innerWidth, height = innerHeight, scale = 1 }) {
	vi.spyOn(view, "width", "get").mockReturnValue(width)
	vi.spyOn(view, "height", "get").mockReturnValue(height)
	vi.spyOn(view, "scale", "get").mockReturnValue(scale)
}
afterEach(() => void vi.restoreAllMocks())

test("a pinch is one, also where Safari makes the window's height smaller with it", () => {
	expect(pinched()).toBe(false)
	const height = window.innerHeight / 2
	vi.spyOn(window, "innerHeight", "get").mockReturnValue(height)
	says({ width: window.innerWidth / 2, height, scale: 2 })
	expect(pinched()).toBe(true)
})

test("neither the keyboard nor Safari's text at 150% is a pinch", () => {
	says({ height: window.innerHeight / 2 })
	expect(pinched()).toBe(false)
	says({ scale: 1.5 })
	expect(pinched()).toBe(false)
	says({ height: window.innerHeight / 2, scale: 1.5 })
	expect(pinched()).toBe(false)
})
