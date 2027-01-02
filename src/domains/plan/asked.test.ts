import { describe, expect, test } from "vitest"
import { addDays } from "@/lib/days"
import { askedEvening, eveningBeside, isLate, nextUp } from "./asked"
import type { Evening, EveningState } from "./evenings"
import type { PlanMeal } from "./rows"

const TODAY = "2026-12-28"
const day = (n: number) => addDays(TODAY, n)
const week = (...states: EveningState[]): Evening[] =>
	Array.from({ length: 7 }, (_, n) => ({ day: day(n), state: states[n] ?? "empty" }))

describe("the evening the Plan asks for", () => {
	test("tonight first, then the next after the last planned one, and none after three", () => {
		expect(askedEvening(week())).toBe(day(0))
		expect(askedEvening(week("planned"))).toBe(day(1))
		expect(askedEvening(week("cooked", "suggested"))).toBe(day(2))
		expect(askedEvening(week("planned", "planned", "planned"))).toBeUndefined()
	})

	test("an open evening before a planned one is left alone", () => {
		expect(askedEvening(week("planned", "empty", "planned"))).toBeUndefined()
		expect(askedEvening(week("empty", "planned"))).toBeUndefined()
	})

	test("an evening whose dinner was skipped is passed over", () => {
		const without = (n: number, ...states: EveningState[]) =>
			week(...states).map((one, i) => (i === n ? { ...one, skipped: true as const } : one))
		expect(askedEvening(without(0))).toBe(day(1))
		expect(askedEvening(without(0), true)).toBe(day(1))
		expect(askedEvening(without(1, "planned"))).toBe(day(2))
		expect(askedEvening(without(1, "planned", "empty", "planned"))).toBe(day(3))
	})

	test("late in the evening it goes on with tomorrow", () => {
		expect(askedEvening(week(), true)).toBe(day(1))
		expect(askedEvening(week("planned"), true)).toBe(day(1))
		expect(askedEvening(week("empty", "planned"), true)).toBe(day(2))
		expect(isLate(new Date(2026, 11, 28, 20, 59).getTime())).toBe(false)
		expect(isLate(new Date(2026, 11, 28, 21).getTime())).toBe(true)
	})
})

test("one green button: tonight's dinner, then what was suggested, then the next one to choose", () => {
	expect(nextUp(week("planned", "suggested", "suggested"), true)).toBe("tonight")
	expect(nextUp(week("suggested", "suggested"), true)).toBe("keep")
	expect(nextUp(week("empty", "suggested", "suggested"), true)).toBe("keep")
	expect(nextUp(week("suggested"), false)).toBe("tonight")
	expect(nextUp(week("cooked"), false)).toBe("ask")
	expect(nextUp([], false)).toBe("ask")
})

describe("the evening in the card beside the list", () => {
	const none = { chosen: null, filled: null }
	const shown = (evenings: Evening[], asking: Partial<Parameters<typeof eveningBeside>[1]> = {}) =>
		eveningBeside(evenings, { ...none, day: askedEvening(evenings), ...asking })?.day

	test("tonight, until it is cooked and they said how it was", () => {
		expect(shown(week("planned"))).toBe(day(0))
		const cooked = week("cooked")
		expect(shown(cooked)).toBe(day(0))
		const meal = { sentiment: "up" } as PlanMeal
		const rated = cooked.map((one, n) => (n ? one : { ...one, meal }))
		expect(shown(rated)).toBe(day(1))
	})

	test("the one somebody chose, while it is one of the seven", () => {
		expect(shown(week("planned"), { chosen: day(4) })).toBe(day(4))
		expect(shown(week("planned"), { chosen: day(-1) })).toBe(day(0))
	})

	test("the one that was just filled leads to the next, and the third back to tonight", () => {
		expect(shown(week(), { filled: day(0) })).toBe(day(0))
		expect(shown(week("planned"), { filled: day(0) })).toBe(day(1))
		expect(shown(week("planned", "planned", "planned"), { filled: day(2) })).toBe(day(0))
		expect(shown(week("empty", "empty", "planned"), { filled: day(2) })).toBe(day(2))
	})

	test("nothing while the evenings are not known", () => {
		expect(shown([])).toBeUndefined()
	})
})
