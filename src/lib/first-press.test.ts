import { expect, test } from "vitest"
import { isSecondTap } from "./first-press"

const at = (timeStamp: number, clientX = 100, clientY = 200) => ({ timeStamp, clientX, clientY })

test("a tap soon after, about there, is the second tap of a double tap", () => {
	expect(isSecondTap(null, at(0))).toBe(false)
	expect(isSecondTap(at(0), at(180, 108, 195))).toBe(true)
	expect(isSecondTap(at(0), at(600))).toBe(false)
	// Another thing, pressed quickly.
	expect(isSecondTap(at(0), at(180, 190))).toBe(false)
})
