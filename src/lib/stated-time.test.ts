import { expect, test } from "vitest"
import { offersTime, statedMinutes } from "./stated-time"

test("a step's stated times read as minutes, ranges at both ends", () => {
	expect(statedMinutes("Sear 2 to 3 minutes a side, roast 1 hr, rest 30 seconds")).toEqual([
		2, 3, 60, 0.5,
	])
	expect(statedMinutes("Add 2 tbsp oil and 200 g pasta")).toEqual([])
})

test("an uncertified time is offered only when its step says it", () => {
	expect(offersTime(25, "Bake for 25 minutes.", false)).toBe(true)
	expect(offersTime(25, "Bake until set.", false)).toBe(false)
	expect(offersTime(25, "Bake until set.", true)).toBe(true)
	expect(offersTime(0, "Bake for 0 minutes.", true)).toBe(false)
})
