// The Plan's rows: one row per dish (the dish is the unit), statuses derived the native way, the
// forward window split into Today and Upcoming, History newest first, and the "Same dinner"
// whisper assigned from the rows actually on screen.
import { expect, test } from "vitest"
import {
	durationLabel,
	historyDays,
	markDishGroups,
	type PlanMeal,
	pickerMeta,
	rowsFromSlot,
	splitUpcoming,
	statusOf,
	subtitleOf,
	type WireSlot,
} from "./rows"

const TODAY = "2026-10-05"

const slot = (over: Partial<WireSlot> & { _id: string }): WireSlot => ({
	_creationTime: 100,
	date: TODAY,
	mealType: "dinner",
	status: "accepted",
	recipe: { _id: `r_${over._id}`, title: `Dish ${over._id}`, times: { total: 35 } },
	dishes: [{ dishId: `d_${over._id}` }],
	...over,
})

test("backend statuses read as suggested, planned, cooked or skipped", () => {
	expect(statusOf("proposed")).toBe("suggested")
	expect(statusOf("accepted")).toBe("planned")
	expect(statusOf("swapped")).toBe("planned")
	expect(statusOf("cooked")).toBe("cooked")
	expect(statusOf("skipped")).toBe("skipped")
	expect(statusOf("something new")).toBe("planned")
	expect(statusOf(undefined)).toBe("planned")
})

test("a one-dish slot is one row keyed by the slot, carrying its dish id and version", () => {
	const [row, ...rest] = rowsFromSlot(slot({ _id: "s1", updatedAt: 500 }))
	expect(rest).toEqual([])
	expect(row).toMatchObject({
		key: "s1",
		slotId: "s1",
		dishId: "d_s1",
		dishCount: 1,
		title: "Dish s1",
		recipeId: "r_s1",
		mealType: "dinner",
		status: "planned",
		date: TODAY,
		totalMinutes: 35,
		version: 500,
	})
})

test("a slot nobody edited is versioned by its creation time", () => {
	expect(rowsFromSlot(slot({ _id: "s1" }))[0]?.version).toBe(100)
})

test("a slot of three dishes is three rows, each with its own status, in the slot's order", () => {
	const rows = rowsFromSlot(
		slot({
			_id: "s2",
			status: "accepted",
			recipe: undefined,
			dishes: [{ dishId: "a" }, { dishId: "b" }, { dishId: "c" }],
			dishesResolved: [
				{ dishId: "a", recipeId: "r1", title: "Fish tacos", status: "cooked" },
				{ dishId: "b", title: "Red rice" },
				{ dishId: "c", recipe: { _id: "r3", title: "Slaw", imageUrl: "https://x/slaw.jpg" } },
			],
		}),
	)
	expect(rows.map((r) => [r.key, r.title, r.status, r.dishOrder, r.dishCount])).toEqual([
		["s2#a", "Fish tacos", "cooked", 0, 3],
		["s2#b", "Red rice", "planned", 1, 3],
		["s2#c", "Slaw", "planned", 2, 3],
	])
	expect(rows[2]?.imageUrl).toBe("https://x/slaw.jpg")
	expect(rows.every((r) => r.alternatives.length === 0)).toBe(true)
})

test("bench slots, nameless slots and unaddressable dishes show no row", () => {
	expect(rowsFromSlot(slot({ _id: "s3", role: "reserve" }))).toEqual([])
	expect(rowsFromSlot(slot({ _id: "s4", recipe: undefined, title: "  " }))).toEqual([])
	const partly = rowsFromSlot(
		slot({
			_id: "s5",
			recipe: undefined,
			dishesResolved: [null, { dishId: "b", title: "Bread" }],
		}),
	)
	expect(partly.map((r) => r.title)).toEqual(["Bread"])
	expect(partly[0]?.dishCount).toBe(2)
})

test("a title-only meal keeps its own name; a legacy slot has no dish id to send", () => {
	const [row] = rowsFromSlot(slot({ _id: "s6", recipe: undefined, title: "Leftovers", dishes: [] }))
	expect(row).toMatchObject({ title: "Leftovers", dishId: undefined })
	const [legacy] = rowsFromSlot(slot({ _id: "s7", dishes: [{ dishId: "legacy" }] }))
	expect(legacy?.dishId).toBeUndefined()
})

test("alternatives keep the backend's index, sort by rank, and drop the selected one", () => {
	const [row] = rowsFromSlot(
		slot({
			_id: "s8",
			selectedAlternativeIndex: 0,
			alternativesResolved: [
				{ recipeId: "a0", title: "Salmon", rank: 1 },
				null,
				{ recipeId: "a2", title: "Tofu bowl", rank: 3, reason: "Uses the tofu" },
				{ recipeId: "a3", title: "Soup", rank: 2, times: { total: 40 } },
			],
		}),
	)
	expect(row?.alternatives.map((a) => [a.index, a.title])).toEqual([
		[3, "Soup"],
		[2, "Tofu bowl"],
	])
	expect(row?.alternatives[0]?.totalMinutes).toBe(40)
})

test("the forward window splits into Today and Upcoming in meal rhythm, dishes in slot order", () => {
	const { today, upcoming } = splitUpcoming(
		[
			slot({ _id: "tue-dinner", date: "2026-10-06" }),
			slot({ _id: "mon-dinner" }),
			slot({ _id: "mon-breakfast", mealType: "breakfast" }),
			slot({ _id: "tue-lunch", date: "2026-10-06", mealType: "lunch" }),
			slot({ _id: "mon-snack", mealType: "snack" }),
		],
		TODAY,
	)
	expect(today.map((r) => r.slotId)).toEqual(["mon-breakfast", "mon-dinner", "mon-snack"])
	expect(upcoming.map((r) => r.slotId)).toEqual(["tue-lunch", "tue-dinner"])
})

test("two dinners on one day keep each meal's dishes together, so the second dish whispers", () => {
	const two = (id: string, created: number) =>
		slot({
			_id: id,
			_creationTime: created,
			recipe: undefined,
			dishes: [{ dishId: `${id}a` }, { dishId: `${id}b` }],
			dishesResolved: [
				{ dishId: `${id}a`, title: `${id} main` },
				{ dishId: `${id}b`, title: `${id} side` },
			],
		})
	const { today } = splitUpcoming([two("early", 100), two("late", 200)], TODAY)
	expect(today.map((r) => r.key)).toEqual([
		"early#earlya",
		"early#earlyb",
		"late#latea",
		"late#lateb",
	])
})

test("History holds past days only, newest first, and drops days with nothing to show", () => {
	const days = historyDays(
		[
			{ date: "2026-10-05", slots: [slot({ _id: "today-cooked", status: "cooked" })] },
			{ date: "2026-10-04", slots: [slot({ _id: "sun", date: "2026-10-04" })] },
			{ date: "2026-10-03", slots: [slot({ _id: "sat", date: "2026-10-03", role: "reserve" })] },
			{ date: "2026-10-01", slots: [slot({ _id: "thu", date: "2026-10-01" })] },
		],
		TODAY,
	)
	expect(days.map((d) => [d.date, d.title, d.subtitle, d.meals.length])).toEqual([
		["2026-10-04", "Yesterday", "4 October", 1],
		["2026-10-01", "Thursday", "1 October", 1],
	])
})

const row = (over: Partial<PlanMeal>): PlanMeal => ({
	key: "k",
	slotId: "s",
	dishCount: 1,
	dishOrder: 0,
	title: "T",
	mealType: "dinner",
	status: "planned",
	date: TODAY,
	alternatives: [],
	...over,
})

test("a meal of several dishes states its day once; the rest whisper Same dinner", () => {
	const marked = markDishGroups([
		row({ key: "a", slotId: "x", dishCount: 3, date: "2026-10-07" }),
		row({ key: "b", slotId: "x", dishCount: 3, dishOrder: 1, date: "2026-10-07" }),
		row({ key: "c", slotId: "x", dishCount: 3, dishOrder: 2, date: "2026-10-07" }),
		row({ key: "d", slotId: "y", date: "2026-10-07", mealType: "lunch" }),
	])
	expect(marked.map((r) => r.dishGroup)).toEqual(["first", "middle", "last", undefined])
	expect(marked.map((r) => subtitleOf(r, TODAY))).toEqual([
		"Wednesday · Dinner",
		"Same dinner",
		"Same dinner",
		"Wednesday · Lunch",
	])
})

test("a dish left alone by a filter reads as an ordinary row again", () => {
	const [only] = markDishGroups([row({ key: "b", slotId: "x", dishCount: 3, dishOrder: 1 })])
	expect(only?.dishGroup).toBeUndefined()
	expect(subtitleOf(row({}), TODAY)).toBe("Dinner")
})

test("a duration reads in minutes and hours, and a loose end names its day", () => {
	expect([durationLabel(35), durationLabel(120), durationLabel(140), durationLabel(0)]).toEqual([
		"35 min",
		"2 hr",
		"2 hr 20 min",
		undefined,
	])
	const past = {
		...rowsFromSlot(slot({ _id: "p1", date: "2026-10-04" }))[0],
		dishGroup: undefined,
	} as PlanMeal
	expect(subtitleOf(past, "2026-10-05")).toBe("Dinner")
	expect(subtitleOf(past, "2026-10-05", true)).toBe("Yesterday · Dinner")
})

test("a picker row says its time, then the cuisine, else how hard it is", () => {
	expect(pickerMeta({ times: { total: 40 }, skillLevel: { level: "easy" } })).toBe("40 min · Easy")
	expect(
		pickerMeta({ times: { total: 45 }, cuisine: "Italian", skillLevel: { level: "hard" } }),
	).toBe("45 min · Italian")
	expect(pickerMeta({ skillLevel: { level: "expert" } })).toBeUndefined()
	expect(pickerMeta({ cuisine: " ", times: { total: 20 } })).toBe("20 min")
})
