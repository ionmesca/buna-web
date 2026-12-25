import { expect, test } from "vitest"
import { formatDuration } from "./duration"

test("a cooking time reads in hours and minutes", () => {
	expect([5, 60, 65, 90, 120].map(formatDuration)).toEqual([
		"5 min",
		"1 hr",
		"1 hr 5 min",
		"1 hr 30 min",
		"2 hr",
	])
})

test("a timer reads to the second", () => {
	expect([0.5, 2.5].map(formatDuration)).toEqual(["30 sec", "2 min 30 sec"])
})
