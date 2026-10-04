// Plan's calendar days: local "YYYY-MM-DD" strings, so Today follows the person's wall clock, also
// across local midnight and a daylight-saving change (Europe/Bucharest leaves summer time on
// 2026-10-25).
import { afterAll, beforeAll, expect, test } from "vitest"
import {
	addDays,
	dayDate,
	dayLabel,
	dayOf,
	daysBetween,
	monthDay,
	relativeDay,
	shortDay,
} from "./days"

let previousTz: string | undefined
beforeAll(() => {
	previousTz = process.env.TZ
	process.env.TZ = "Europe/Bucharest"
})
afterAll(() => {
	process.env.TZ = previousTz
})

test("a day is the local calendar day, not the UTC one", () => {
	// 23:30 UTC on the 4th is 02:30 on the 5th in Bucharest (UTC+3 in summer).
	expect(dayOf(Date.parse("2026-10-04T23:30:00Z"))).toBe("2026-10-05")
	// One minute before local midnight is still the 4th.
	expect(dayOf(Date.parse("2026-10-04T20:59:00Z"))).toBe("2026-10-04")
})

test("adding days crosses month ends and the daylight-saving change as whole days", () => {
	expect(addDays("2026-10-24", 1)).toBe("2026-10-25")
	expect(addDays("2026-10-25", 1)).toBe("2026-10-26")
	expect(addDays("2026-10-31", 1)).toBe("2026-11-01")
	expect(addDays("2026-03-01", -1)).toBe("2026-02-28")
	expect(addDays("2026-10-05", 182)).toBe("2027-04-05")
	expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2)
	expect(daysBetween("2026-10-26", "2026-10-24")).toBe(-2)
})

test("the day after the clocks go back is still tomorrow at 23:59 and today at 00:01", () => {
	const lateOn25th = Date.parse("2026-10-25T21:59:00Z") // 23:59 local (UTC+2 after the change)
	const earlyOn26th = Date.parse("2026-10-25T22:01:00Z") // 00:01 local on the 26th
	expect(relativeDay("2026-10-26", dayOf(lateOn25th))).toBe("Tomorrow")
	expect(relativeDay("2026-10-26", dayOf(earlyOn26th))).toBe("Today")
})

test("relative day names read Today, Tomorrow, Yesterday, then the weekday", () => {
	const today = "2026-10-05" // a Monday
	expect(relativeDay("2026-10-05", today)).toBe("Today")
	expect(relativeDay("2026-10-06", today)).toBe("Tomorrow")
	expect(relativeDay("2026-10-04", today)).toBe("Yesterday")
	expect(relativeDay("2026-10-08", today)).toBe("Thursday")
	expect(relativeDay("2026-10-01", today)).toBe("Thursday")
})

test("date lines read the way the native Plan writes them", () => {
	expect(dayDate("2026-10-05")).toBe("Mon 5 October")
	expect(monthDay("2026-10-05")).toBe("5 October")
	expect(shortDay("2026-10-10")).toBe("Sat 10")
})

test("a row's day is relative within a week and a date beyond it", () => {
	expect(dayLabel("2026-10-07", "2026-10-05")).toBe("Wednesday")
	expect(dayLabel("2026-10-21", "2026-10-05")).toBe("Wed 21 October")
})
