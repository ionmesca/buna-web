import { expect, test } from "vitest"
import type { Dish } from "./dishes"
import { openingOf } from "./opening"

const at = (hour: number) => new Date(2026, 9, 5, hour).getTime()
const dish = (fields: Partial<Dish> = {}): Dish => ({
	title: "Fish tacos",
	date: "2026-10-05",
	mealType: "dinner",
	status: "accepted",
	slotId: "s1",
	picture: {},
	...fields,
})
const tomorrow = dish({ title: "Dal", date: "2026-10-06", slotId: "s2" })
const says = (...given: Parameters<typeof openingOf>) => openingOf(...given).asks.map((a) => a.says)

test("opens on tonight's dinner, and asks about it", () => {
	const plan = [dish({ mealType: "lunch", title: "Soup" }), dish(), tomorrow]
	expect(openingOf(plan, at(17), true)).toMatchObject({
		title: "Fish tacos tonight",
		dish: { slotId: "s1" },
	})
	expect(says(plan, at(17), true)).toEqual([
		"Something else tonight",
		"What's missing for tonight?",
		"Plan the next three days",
	])
})

test("one that is only suggested is a question", () => {
	expect(openingOf([dish({ status: "proposed" })], at(17), true).title).toBe("Fish tacos tonight?")
})

test("on tomorrow's once tonight's is cooked, or the evening is over", () => {
	expect(openingOf([dish({ status: "cooked" }), tomorrow], at(19), true).title).toBe("Dal tomorrow")
	expect(openingOf([dish(), tomorrow], at(22), true).title).toBe("Dal tomorrow")
	expect(says([dish()], at(22), true)).toContain("Something quick for tomorrow")
})

test("a dinner of several dishes is not over with the first of them", () => {
	const pie = dish({ title: "Pie", status: "cooked", dishId: "a" })
	const roast = dish({ title: "Roast", dishId: "b" })
	expect(openingOf([pie, roast, tomorrow], at(14), true).title).toBe("Roast tonight")
	const left = { ...roast, status: "skipped" }
	expect(openingOf([pie, left, tomorrow], at(19), true).title).toBe("Dal tomorrow")
})

test("with nothing planned it asks what there could be", () => {
	for (const none of [[], [dish({ status: "skipped" })], [tomorrow]]) {
		const opening = openingOf(none, at(17), true)
		expect(opening.title).toBe("What's for dinner?")
		expect(opening.dish).toBeUndefined()
	}
	expect(says([], at(17), true)[0]).toBe("What can I make with what's at home?")
})

test("somebody who never asked anything finds out first what there is to ask", () => {
	expect(says([dish()], at(17), false)).toEqual([
		"What can you do?",
		"Something else tonight",
		"Plan the next three days",
	])
})
