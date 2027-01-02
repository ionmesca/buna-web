import { expect, test } from "vitest"
import { offsetOf, restAt, roundTo, settle } from "./roll"

test("after the last comes the first, the short way round", () => {
	expect(roundTo(-1, 8)).toBe(7)
	expect(roundTo(9, 8)).toBe(1)
	expect(offsetOf(7, 0, 8)).toBe(-1)
	expect(offsetOf(1, 0, 8)).toBe(1)
	expect(offsetOf(0, 7.5, 8)).toBe(0.5)
})

test("let go slowly it takes the nearest; a flick takes one more, never a whole round", () => {
	expect(restAt({ at: 2.3, from: 2, speed: 0 })).toBe(2)
	expect(restAt({ at: 2.6, from: 2, speed: 0 })).toBe(3)
	expect(restAt({ at: 2.1, from: 2, speed: 2 })).toBe(3)
	expect(restAt({ at: 1.9, from: 2, speed: -2 })).toBe(1)
	expect(restAt({ at: 2.4, from: 2, speed: 90 })).toBe(4)
})

test("the spring comes to rest where it is sent, also on slow frames", () => {
	for (const seconds of [1 / 120, 1 / 60, 0.032]) {
		let now = { at: 0, speed: 0 }
		for (let time = 0; time < 2; time += seconds) now = settle(now, 1, seconds, { k: 120, c: 19 })
		expect(now.at).toBeCloseTo(1, 3)
		expect(now.speed).toBeCloseTo(0, 2)
	}
})
