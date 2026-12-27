import { afterEach, expect, test, vi } from "vitest"
import { pinched } from "./pinch"

const view = window.visualViewport as VisualViewport
/** What Safari says: how much of the page's height is on screen, and at what scale. */
function says(height: number, scale: number) {
	vi.spyOn(view, "height", "get").mockReturnValue(height)
	vi.spyOn(view, "scale", "get").mockReturnValue(scale)
}
afterEach(() => {
	vi.restoreAllMocks()
	pinched()
})

test("a pinch is one, and over once the whole page is on screen again", () => {
	expect(pinched()).toBe(false)
	says(window.innerHeight / 2, 2)
	expect(pinched()).toBe(true)
	says(window.innerHeight, 1)
	expect(pinched()).toBe(false)
})

test("Safari's text at 150% is no pinch, with the keyboard down or up", () => {
	says(window.innerHeight, 1.5)
	expect(pinched()).toBe(false)
	says(window.innerHeight - 225, 1.5)
	expect(pinched()).toBe(false)
	says(window.innerHeight / 2, 3)
	expect(pinched()).toBe(true)
})
