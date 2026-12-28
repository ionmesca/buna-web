import { expect, test } from "vitest"
import { addMonths, monthName, monthOf, monthWeeks } from "./month"

test("months go on over the end of a year, both ways", () => {
	expect(monthOf("2026-12-27")).toBe("2026-12")
	expect([1, 2, -1, -12, 13].map((n) => addMonths("2026-12", n))).toEqual([
		"2027-01",
		"2027-02",
		"2026-11",
		"2025-12",
		"2028-01",
	])
})

test("a month is whole weeks from Monday, with the days beside it", () => {
	const weeks = monthWeeks("2026-12")
	expect(weeks).toHaveLength(5)
	expect(weeks[0]?.slice(0, 2)).toEqual(["2026-11-30", "2026-12-01"])
	expect(weeks.at(-1)?.at(-1)).toBe("2027-01-03")
	expect(weeks.every((week) => week.length === 7)).toBe(true)
	// A February that starts on a Monday is four weeks and no more.
	expect(monthWeeks("2027-02")).toHaveLength(4)
	// A month whose first is a Sunday needs six.
	expect(monthWeeks("2026-11")).toHaveLength(6)
})

test("another year is named", () => {
	expect(monthName("2026-12", "2026-12-27")).toBe("December")
	expect(monthName("2027-01", "2026-12-27")).toBe("January 2027")
})
