// A meal as its Read page takes it: the state its verbs are gated on, its words, and finding it by
// the address a link carries.
import { expect, test } from "vitest"
import { findMealRow, readPlanOf } from "./meal-read"
import type { PlanMeal } from "./rows"

const TODAY = "2026-10-05"

const row = (over: Partial<PlanMeal> = {}): PlanMeal => ({
	key: "s1",
	slotId: "s1",
	dishCount: 1,
	dishOrder: 0,
	title: "Lentil soup",
	recipeId: "r1",
	mealType: "dinner",
	status: "planned",
	date: TODAY,
	alternatives: [],
	...over,
})
const alt = { index: 0, recipeId: "r9", title: "Tofu bowl" }

test("tonight's planned dinner reads as today's, with its swaps, its reason and its version", () => {
	expect(
		readPlanOf(row({ alternatives: [alt], reason: "Uses the squash", version: 77 }), TODAY),
	).toEqual({
		slotId: "s1",
		date: TODAY,
		version: 77,
		meal: { status: "planned", when: "today", alternatives: 1, oneOfMany: false },
		// Away from the Plan list no day header is above it, so even today's meal names its day.
		subtitle: "Today · Dinner",
		reason: "Uses the squash",
	})
})

test("a suggestion ahead names its day; one dish of several says so", () => {
	const plan = readPlanOf(
		row({ status: "suggested", date: "2026-10-06", dishId: "d2", dishCount: 2, dishOrder: 1 }),
		TODAY,
	)
	expect(plan).toMatchObject({
		dishId: "d2",
		meal: { status: "suggested", when: "future", oneOfMany: true },
		subtitle: "Tomorrow · Dinner · 2 of 2 dishes",
	})
	expect(readPlanOf(row({ date: "2026-10-04" }), TODAY).meal?.when).toBe("past")
})

test("a link finds its dish; without a dish it finds the meal's first", () => {
	const rows = [row({ key: "s1#a", dishId: "a" }), row({ key: "s1#b", dishId: "b", dishOrder: 1 })]
	expect(findMealRow(rows, { slotId: "s1", dishId: "b" })?.key).toBe("s1#b")
	expect(findMealRow(rows, { slotId: "s1" })?.key).toBe("s1#a")
	expect(findMealRow(rows, { slotId: "s2" })).toBeUndefined()
	expect(findMealRow(rows, { slotId: "s1", dishId: "gone" })).toBeUndefined()
})
