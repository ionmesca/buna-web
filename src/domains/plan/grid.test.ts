// The desktop grid buckets the rolling horizon into day columns: today through the last planned
// day (at least a week), every day present even when empty, three meals shown per column and the
// rest counted.
import { expect, test } from "vitest"
import { GRID_VISIBLE_MEALS, gridColumns } from "./grid"
import type { PlanMeal } from "./rows"

const TODAY = "2026-10-05"
const meal = (key: string, date: string, mealType: PlanMeal["mealType"] = "dinner"): PlanMeal => ({
	key,
	slotId: key,
	dishCount: 1,
	dishOrder: 0,
	title: key,
	mealType,
	status: "planned",
	date,
	alternatives: [],
})

test("a sparse plan still shows a week of day columns, empty days included", () => {
	const columns = gridColumns([meal("a", "2026-10-06")], TODAY)
	expect(columns.map((c) => c.date)).toEqual([
		"2026-10-05",
		"2026-10-06",
		"2026-10-07",
		"2026-10-08",
		"2026-10-09",
		"2026-10-10",
		"2026-10-11",
	])
	expect(columns[0]).toMatchObject({ label: "Today", short: "Mon 5", meals: [], more: 0 })
	expect(columns[1]?.meals.map((m) => m.key)).toEqual(["a"])
})

test("columns reach the last planned day, past a gap", () => {
	const columns = gridColumns([meal("party", "2026-10-20")], TODAY)
	expect(columns.at(-1)?.date).toBe("2026-10-20")
	expect(columns).toHaveLength(16)
})

test("a busy day shows three meals in rhythm and counts the rest", () => {
	const columns = gridColumns(
		[
			meal("d", TODAY, "dinner"),
			meal("s", TODAY, "snack"),
			meal("b", TODAY, "breakfast"),
			meal("l", TODAY, "lunch"),
		],
		TODAY,
	)
	expect(GRID_VISIBLE_MEALS).toBe(3)
	expect(columns[0]?.meals.map((m) => m.key)).toEqual(["b", "l", "d"])
	expect(columns[0]?.more).toBe(1)
})
