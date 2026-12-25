import { describe, expect, test } from "vitest"
import { thumbAt } from "./scroll-bar"

describe("where the scroll thumb stands", () => {
	test("as long as the part in view, from one end of the lane to the other", () => {
		expect(thumbAt({ all: 1000, view: 500, top: 0 }, 500)).toEqual({ size: 250, at: 0 })
		expect(thumbAt({ all: 1000, view: 500, top: 250 }, 500)).toEqual({ size: 250, at: 125 })
		expect(thumbAt({ all: 1000, view: 500, top: 500 }, 500)).toEqual({ size: 250, at: 250 })
	})
	test("never too short to catch, and still reaches the end", () => {
		expect(thumbAt({ all: 100_000, view: 500, top: 99_500 }, 500)).toEqual({ size: 32, at: 468 })
	})
	test("stays in its lane while the page is pulled past an end", () => {
		expect(thumbAt({ all: 1000, view: 500, top: -80 }, 500)?.at).toBe(0)
		expect(thumbAt({ all: 1000, view: 500, top: 580 }, 500)?.at).toBe(250)
	})
	test("none when all of the page is in view, or no room for it", () => {
		expect(thumbAt({ all: 500, view: 500, top: 0 }, 500)).toBeNull()
		expect(thumbAt({ all: 500.6, view: 500, top: 0 }, 500)).toBeNull()
		expect(thumbAt({ all: 1000, view: 30, top: 0 }, 30)).toBeNull()
	})
})
