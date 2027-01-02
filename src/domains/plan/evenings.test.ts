import { expect, test } from "vitest"
import { evenings } from "./evenings"
import type { PlanMeal } from "./rows"

const TODAY = "2026-12-27"
const dinner = (over: Partial<PlanMeal>): PlanMeal => ({
	key: over.title ?? "meal",
	slotId: "slot",
	dishCount: 1,
	dishOrder: 0,
	title: "Fish tacos",
	mealType: "dinner",
	status: "planned",
	date: TODAY,
	alternatives: [],
	...over,
})

test("seven evenings from today, over the end of the year", () => {
	const days = evenings([], TODAY)
	expect(days.map((evening) => evening.day)).toEqual([
		"2026-12-27",
		"2026-12-28",
		"2026-12-29",
		"2026-12-30",
		"2026-12-31",
		"2027-01-01",
		"2027-01-02",
	])
	expect(days.every((evening) => evening.state === "empty" && !evening.meal)).toBe(true)
})

test("an evening has its dinner's state; other meals do not count", () => {
	const [tonight, tomorrow, third] = evenings(
		[
			dinner({ title: "Pancakes", mealType: "breakfast", status: "cooked" }),
			dinner({ title: "Lentil curry" }),
			dinner({ title: "Salmon", date: "2026-12-28", status: "suggested" }),
			dinner({ title: "Sandwich", date: "2026-12-29", mealType: "lunch" }),
		],
		TODAY,
	)
	expect(tonight).toMatchObject({ state: "planned", meal: { title: "Lentil curry" } })
	expect(tomorrow).toMatchObject({ state: "suggested", meal: { title: "Salmon" } })
	expect(third?.state).toBe("empty")
})

test("a skipped dinner leaves the table empty", () => {
	const [tonight, tomorrow] = evenings([dinner({ status: "skipped" })], TODAY)
	expect(tonight).toEqual({ day: TODAY, state: "empty", skipped: true })
	expect(tomorrow?.skipped).toBeUndefined()
	const instead = [dinner({ status: "skipped" }), dinner({ title: "Soup" })]
	expect(evenings(instead, TODAY)[0]).toMatchObject({ state: "planned", meal: { title: "Soup" } })
	expect(evenings(instead, TODAY)[0]?.skipped).toBeUndefined()
})

test("of several dishes, the first still to cook; cooked once all are", () => {
	const rice = dinner({ title: "Rice", dishOrder: 1 })
	const [half] = evenings([dinner({ status: "cooked" }), rice], TODAY)
	expect(half).toMatchObject({ state: "planned", meal: { title: "Rice" } })
	const [all] = evenings([dinner({ status: "cooked" }), { ...rice, status: "cooked" }], TODAY)
	expect(all).toMatchObject({ state: "cooked", meal: { title: "Fish tacos" } })
})

test("a meal with no day is today's", () => {
	expect(evenings([dinner({ date: "" })], TODAY)[0]?.state).toBe("planned")
})

test("the dish that clashes with an allergy is the one on the table", () => {
	const clashes = [{ person: "Mia", allergy: "peanut", ingredient: "2 tbsp Peanut butter" }]
	const satay = dinner({ title: "Satay", dishOrder: 1, clashes })
	expect(evenings([dinner({}), satay], TODAY)[0]?.meal?.title).toBe("Satay")
})
