import { expect, test } from "vitest"
import { formatDuration, formatDurationRange } from "./duration"

test("a cooking time reads in hours and minutes", () => {
	expect([5, 60, 65, 90, 120].map(formatDuration)).toEqual([
		"5 min",
		"1 hr",
		"1 hr 5 min",
		"1 hr 30 min",
		"2 hr",
	])
})

test("from two days on it reads in days, and minutes no longer count", () => {
	expect([1440, 2879, 2880, 2881, 3240, 30240].map(formatDuration)).toEqual([
		"24 hr",
		"47 hr 59 min",
		"2 days",
		"2 days",
		"2 days 6 hr",
		"21 days",
	])
	expect(formatDurationRange(2880, 4320)).toBe("2–3 days")
	expect(formatDurationRange(2885, 2895)).toBe("2 days")
})

test("a timer reads to the second", () => {
	expect([0.5, 2.5].map(formatDuration)).toEqual(["30 sec", "2 min 30 sec"])
})

test("a stated range reads as one length, its unit said once", () => {
	expect(formatDurationRange(3, 4)).toBe("3–4 min")
	expect(formatDurationRange(60, 120)).toBe("1–2 hr")
	expect(formatDurationRange(45, 60)).toBe("45 min–1 hr")
	expect(formatDurationRange(60, 90)).toBe("1 hr–1 hr 30 min")
	expect(formatDurationRange(undefined, 20)).toBe("20 min")
	expect(formatDurationRange(20, 20)).toBe("20 min")
})
