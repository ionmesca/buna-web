// Cook and Done's pure rules: copy that depends on counts and positions, timers a step offers,
// the cook URL's meal address, and the keys Cook answers.
import { describe, expect, test } from "vitest"
import {
	addDays,
	cookKeyIntent,
	cookPath,
	doneSubtitle,
	finishLabel,
	formatClock,
	localDay,
	mealFromSearch,
	mealQueue,
	nextCookCount,
	nextDishLine,
	ordinal,
	plannedDish,
	stepTimers,
	timerName,
} from "./rules"

describe("Done's count", () => {
	test("ordinals read the way people say them", () => {
		expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31, 101, 111, 112].map(ordinal)).toEqual([
			"1st",
			"2nd",
			"3rd",
			"4th",
			"11th",
			"12th",
			"13th",
			"21st",
			"22nd",
			"23rd",
			"31st",
			"101st",
			"111th",
			"112th",
		])
	})

	test("the cook being finished counts, and a never-made recipe is the first time", () => {
		expect(nextCookCount(undefined)).toBe(1)
		expect(nextCookCount(0)).toBe(1)
		expect(nextCookCount(11)).toBe(12)
		expect(nextCookCount(-3)).toBe(1)
	})

	test("the subtitle names the dish and the time", () => {
		expect(doneSubtitle("Banana pancakes", 1)).toBe("Banana pancakes · your 1st time")
		expect(doneSubtitle("Banana pancakes", 12)).toBe("Banana pancakes · your 12th time")
	})
})

describe("the finish button", () => {
	test("one dish is cooked; a dish with more to follow is done; the last of several is eaten", () => {
		expect(finishLabel({ title: "Ragù", count: 1, hasNext: false })).toBe("I cooked it")
		expect(finishLabel({ title: "Rice", count: 2, hasNext: true })).toBe("Rice done")
		expect(finishLabel({ title: "Curry", count: 2, hasNext: false })).toBe("We ate it")
	})
})

describe("timers", () => {
	test("a clock reads minutes and seconds, never below zero", () => {
		expect(formatClock(0)).toBe("0:00")
		expect(formatClock(65)).toBe("1:05")
		expect(formatClock(3600)).toBe("60:00")
		expect(formatClock(-4)).toBe("0:00")
	})

	test("a timer names itself from its step when the recipe gives it no label", () => {
		expect(timerName("Pour in the wine and simmer, stirring.")).toBe("Pour in the wine")
		expect(timerName("Add the mince and brown it")).toBe("Add the mince")
		expect(timerName("Rest")).toBe("Rest")
	})

	test("a step offers every declared timer, in order, with positive durations only", () => {
		const step = {
			text: "Fry each side.",
			timers: [
				{ id: "a", label: "First side", durationMinutes: 3 },
				{ id: "b", label: "Broken", durationMinutes: 0 },
				{ id: "c", label: "Second side", durationMinutes: 3 },
			],
		}
		expect(stepTimers(step, 2, undefined).map((t) => [t.id, t.label, t.seconds])).toEqual([
			["2:a", "First side", 180],
			["2:c", "Second side", 180],
		])
	})

	test("a stated range keeps its start beside the time that counts down", () => {
		const step = {
			text: "Simmer 20 to 25 minutes.",
			timers: [{ id: "a", label: "Simmer the sauce", durationMinutes: 25, durationMinutesMin: 20 }],
		}
		expect(stepTimers(step, 0, "needs_review")[0]).toMatchObject({ seconds: 1500, fromMinutes: 20 })
	})

	test("an old recipe's single timerMinutes becomes one timer named from the step", () => {
		expect(
			stepTimers({ text: "Simmer the sauce, covered.", timerMinutes: 20 }, 4, "cook_ready"),
		).toEqual([{ id: "4:legacy", stepIndex: 4, label: "Simmer the sauce", seconds: 1200 }])
	})

	test("an uncertified import offers a timer only when the step states that time", () => {
		const unstated = { text: "Bake.", timers: [{ id: "t", label: "Bake", durationMinutes: 25 }] }
		expect(stepTimers(unstated, 0, "needs_review")).toEqual([])
		expect(stepTimers(unstated, 0, "extracted")).toEqual([])
		expect(stepTimers(unstated, 0, "cook_ready")).toHaveLength(1)
		expect(stepTimers(unstated, 0, undefined)).toHaveLength(1)

		const stated = {
			text: "Bake for 25 minutes, then rest 1½ hours.",
			timers: [
				{ id: "a", label: "Bake", durationMinutes: 25 },
				{ id: "b", label: "Rest", durationMinutes: 90 },
				{ id: "c", label: "Cool", durationMinutes: 10 },
			],
		}
		expect(stepTimers(stated, 1, "needs_review").map((t) => t.label)).toEqual(["Bake", "Rest"])
		expect(
			stepTimers({ text: "Simmer 10-12 min.", timerMinutes: 12 }, 0, "extracted"),
		).toHaveLength(1)
	})
})

describe("the cook URL", () => {
	test("a meal is addressed by slot, and by dish within it, like the Read page", () => {
		expect(mealFromSearch({ slot: "slot_1" })).toEqual({ slotId: "slot_1" })
		expect(mealFromSearch({ slot: "slot_1", dish: "dish_b" })).toEqual({
			slotId: "slot_1",
			dishId: "dish_b",
		})
		expect(mealFromSearch({ slot: "" })).toBeUndefined()
		expect(mealFromSearch({ dish: "dish_b" })).toBeUndefined()
		expect(mealFromSearch({})).toBeUndefined()
	})

	test("cook paths carry the meal, the servings and the 1-based step, and nothing when absent", () => {
		expect(cookPath("r 1", {})).toBe("/recipes/r%201/cook")
		expect(cookPath("r1", { meal: { slotId: "s1", dishId: "d2" }, servings: 6, step: 3 })).toBe(
			"/recipes/r1/cook?slot=s1&dish=d2&servings=6&step=3",
		)
		expect(
			cookPath("r1", { meal: { slotId: "s1", dishId: "d2" }, servings: 6, step: 2, done: true }),
		).toBe("/recipes/r1/done?slot=s1&dish=d2")
	})
})

describe("the keys Cook answers", () => {
	const base = { inField: false, onButton: false }
	test("forward, back, timer and ingredients", () => {
		for (const key of ["ArrowRight", "ArrowDown", " ", "j", "J"])
			expect(cookKeyIntent({ ...base, key })).toBe("next")
		for (const key of ["ArrowLeft", "ArrowUp", "k", "K"])
			expect(cookKeyIntent({ ...base, key })).toBe("previous")
		expect(cookKeyIntent({ ...base, key: "t" })).toBe("timer")
		expect(cookKeyIntent({ ...base, key: "i" })).toBe("ingredients")
		expect(cookKeyIntent({ ...base, key: "Escape" })).toBe("escape")
	})

	test("Space is Next even on a focused button, Enter is the button's own, and fields keep their keys", () => {
		expect(cookKeyIntent({ key: " ", inField: false, onButton: true })).toBe("next")
		expect(cookKeyIntent({ key: "Enter", inField: false, onButton: true })).toBeNull()
		expect(cookKeyIntent({ key: "j", inField: true, onButton: false })).toBeNull()
		expect(cookKeyIntent({ key: "Escape", inField: true, onButton: false })).toBe("escape")
	})

	test("modified keys belong to the browser", () => {
		expect(cookKeyIntent({ ...base, key: "j", modified: true })).toBeNull()
	})
})

describe("the dinner's queue", () => {
	const slot = (
		dishes: Array<{ dishId: string; recipeId: string; title: string; status: string }>,
	) => ({
		_id: "s1",
		status: "accepted",
		dishes,
		dishesResolved: dishes.length > 1 ? dishes : undefined,
	})
	const rice = { dishId: "d1", recipeId: "r1", title: "Rice", status: "accepted" }
	const curry = { dishId: "d2", recipeId: "r2", title: "Curry", status: "accepted" }
	const salad = { dishId: "d3", recipeId: "r3", title: "Salad", status: "cooked" }
	const pie = { dishId: "d4", recipeId: "r4", title: "Pie", status: "skipped" }

	test("no meal, or a recipe the meal does not hold, cooks alone", () => {
		expect(mealQueue(undefined, "r9", undefined)).toBeUndefined()
		expect(mealQueue(slot([rice, curry]), "r7", undefined)).toBeUndefined()
	})

	test("one dish has no next", () => {
		expect(mealQueue(slot([rice]), "r1", undefined)).toMatchObject({
			evening: [{ dishId: "d1", cooked: false }],
			current: 0,
			next: undefined,
		})
	})

	test("the next dish is the first still to cook after this one, then from the top", () => {
		expect(mealQueue(slot([rice, curry, salad]), "r1", "d1")?.next?.title).toBe("Curry")
		expect(mealQueue(slot([rice, curry, salad]), "r2", "d2")?.next?.title).toBe("Rice")
		expect(mealQueue(slot([rice, salad]), "r1", "d1")?.next).toBeUndefined()
		expect(mealQueue(slot([rice, pie]), "r1", "d1")?.next).toBeUndefined()
	})

	test("the dish is found by its recipe when the address names only the meal", () => {
		expect(mealQueue(slot([rice, curry]), "r2", undefined)?.current).toBe(1)
	})

	test("the evening counts its dishes and those already cooked", () => {
		const queue = mealQueue(slot([rice, curry, salad]), "r1", "d1")
		expect(queue?.evening.map((d) => d.cooked)).toEqual([false, false, true])
	})

	test("the next dish brings its picture and time, and the line that names it says so", () => {
		const recipe = { imageUrl: "big.webp", thumbUrl: "small.webp", times: { total: 25 } }
		const queue = mealQueue(slot([rice, { ...curry, recipe }] as never), "r1", "d1")
		expect(queue?.next).toMatchObject({ imageUrl: "small.webp", minutes: 25 })
		expect(nextDishLine({ title: "Curry", minutes: 25 })).toBe("Next: Curry, about 25 minutes.")
		expect(nextDishLine({ title: "Eggs", minutes: 1 })).toBe("Next: Eggs, about 1 minute.")
		expect(nextDishLine({ title: "Curry" })).toBe("Next: Curry.")
	})

	test("finishing checks the dish still holds the recipe, and sends back the meal's version", () => {
		const meal = { ...slot([rice, curry]), _creationTime: 5, updatedAt: 9 }
		expect(plannedDish(meal, "r1", "d1")).toEqual({ kind: "holds", dishId: "d1", version: 9 })
		expect(plannedDish(meal, "r2", undefined)).toEqual({ kind: "holds", dishId: "d2", version: 9 })
		expect(plannedDish({ ...slot([rice]), _creationTime: 5 }, "r1", undefined)).toMatchObject({
			version: 5,
		})
		expect(plannedDish(meal, "r9", "d1")).toEqual({ kind: "changed" })
		expect(plannedDish(meal, "r9", undefined)).toEqual({ kind: "changed" })
		expect(plannedDish(meal, "r1", "d9")).toEqual({ kind: "gone" })
		expect(plannedDish(undefined, "r1", "d1")).toEqual({ kind: "gone" })
		const legacy = { _id: "s2", status: "accepted", recipeId: "r1", updatedAt: 3 }
		expect(plannedDish(legacy, "r1", undefined)).toEqual({ kind: "holds", version: 3 })
		expect(plannedDish(legacy, "r2", undefined)).toEqual({ kind: "changed" })
	})
})

describe("calendar days", () => {
	test("days move by the calendar, across month ends and the October clock change", () => {
		expect(addDays("2026-10-24", 2)).toBe("2026-10-26")
		expect(addDays("2026-10-31", 1)).toBe("2026-11-01")
		expect(addDays("2026-01-01", -14)).toBe("2025-12-18")
	})

	test("today is the local calendar day", () => {
		const lateEvening = new Date(2026, 9, 25, 23, 30).getTime()
		expect(localDay(lateEvening)).toBe("2026-10-25")
	})
})
