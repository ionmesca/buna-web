// What was just changed is forgotten a few seconds after the last change, and only then.
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { JUST_CHANGED_MS, justChanged, noteChanged } from "./just-changed"

beforeEach(() => vi.useFakeTimers({ now: 1000 }))
afterEach(() => {
	vi.runAllTimers()
	vi.useRealTimers()
})

test("each key says when it last changed, until a while after the last change", () => {
	noteChanged(["limes"])
	vi.advanceTimersByTime(JUST_CHANGED_MS - 1)
	noteChanged(["garlic"])
	expect(Object.fromEntries(justChanged())).toEqual({
		limes: 1000,
		garlic: 1000 + JUST_CHANGED_MS - 1,
	})
	vi.advanceTimersByTime(JUST_CHANGED_MS)
	expect(justChanged().size).toBe(0)
})

test("nothing noted changes nothing", () => {
	const before = justChanged()
	noteChanged([])
	expect(justChanged()).toBe(before)
})
