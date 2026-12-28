import { describe, expect, it } from "vitest"
import { cookedMost, cookedTimes } from "./cooked-most"
import { historyDays, type WireSlot } from "./rows"

const TODAY = "2026-12-27"

const slot = (date: string, recipe: string, more: Partial<WireSlot> = {}): WireSlot => ({
	_id: `${date}-${recipe}`,
	date,
	status: "cooked",
	recipe: { _id: recipe, title: recipe },
	...more,
})

const days = (...slots: WireSlot[]) =>
	historyDays(
		[...new Set(slots.map((each) => each.date ?? ""))].map((date) => ({
			date,
			slots: slots.filter((each) => each.date === date),
		})),
		TODAY,
	)

const names = (of: ReturnType<typeof cookedMost>) =>
	of.map(({ meal, times }) => [meal.title, times])

describe("cookedMost", () => {
	it("has each recipe once, most cooked first", () => {
		const history = days(
			slot("2026-12-20", "dal"),
			slot("2026-12-22", "tacos"),
			slot("2026-12-24", "dal"),
		)
		expect(names(cookedMost(history))).toEqual([
			["dal", 2],
			["tacos", 1],
		])
	})

	it("counts what was cooked before these days, by the recipe's own count", () => {
		const history = days(
			slot("2026-12-24", "dal"),
			slot("2026-12-20", "pie", { recipe: { _id: "pie", title: "pie", timesMade: 5 } }),
		)
		expect(names(cookedMost(history))).toEqual([
			["pie", 5],
			["dal", 1],
		])
	})

	it("puts the one cooked last first among equals", () => {
		const history = days(slot("2026-12-20", "dal"), slot("2026-12-24", "tacos"))
		expect(names(cookedMost(history)).map(([name]) => name)).toEqual(["tacos", "dal"])
	})

	it("leaves out what was skipped, not marked, or has no recipe", () => {
		const history = days(
			slot("2026-12-20", "dal", { status: "skipped" }),
			slot("2026-12-21", "tacos", { status: "accepted" }),
			slot("2026-12-22", "leftovers", { recipe: undefined, title: "Leftovers" }),
		)
		expect(cookedMost(history)).toEqual([])
	})

	it("stops at six", () => {
		const history = days(...Array.from({ length: 9 }, (_, i) => slot(`2026-12-1${i}`, `dish ${i}`)))
		expect(cookedMost(history)).toHaveLength(6)
	})

	it("says how often in words", () => {
		expect(cookedTimes(1)).toBe("Cooked once")
		expect(cookedTimes(4)).toBe("Cooked 4 times")
	})
})
