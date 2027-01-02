// Plan rules: what a row's state lets a person do (relaxed marks, the circle opens the meal), the
// meal menu per status, the filter algebra, the empty-state variants and the add-meal default.
import { expect, test } from "vitest"
import type { PlanMeal } from "./rows"
import {
	addMealDefault,
	applyFilters,
	feedbackOn,
	filterOptions,
	keepAfter,
	keepable,
	mealMenu,
	moveButtonLabel,
	moveChoice,
	parseFilters,
	rowState,
	serializeFilters,
	weekState,
} from "./rules"

const TODAY = "2026-10-05"
const YESTERDAY = "2026-10-04"
const TOMORROW = "2026-10-06"

const row = (over: Partial<PlanMeal> = {}): PlanMeal => ({
	key: "s1",
	slotId: "s1",
	dishId: "d1",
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

test("a past day nobody marked recedes like a cooked or skipped one, and nothing asks", () => {
	expect(rowState(row({ date: YESTERDAY }), TODAY)).toMatchObject({
		recedes: true,
		unconfirmed: true,
		opensRecipe: false,
	})
	expect(rowState(row({ status: "cooked" }), TODAY)).toMatchObject({
		recedes: true,
		unconfirmed: false,
	})
	expect(rowState(row({ status: "skipped", date: TOMORROW }), TODAY).recedes).toBe(true)
	expect(rowState(row({ date: TOMORROW }), TODAY)).toMatchObject({
		recedes: false,
		opensRecipe: true,
	})
})

test("swap is offered only on an unresolved meal still ahead that has another option", () => {
	expect(rowState(row({ alternatives: [alt] }), TODAY).canSwap).toBe(true)
	expect(rowState(row({ alternatives: [] }), TODAY).canSwap).toBe(false)
	expect(rowState(row({ alternatives: [alt], date: YESTERDAY }), TODAY).canSwap).toBe(false)
	expect(rowState(row({ alternatives: [alt], status: "skipped" }), TODAY).canSwap).toBe(false)
})

const labels = (r: PlanMeal) => mealMenu(r, TODAY).map((entry) => entry.label)

test("the meal menu offers each status its own verbs, then Move, View recipe, and Remove, except cooked", () => {
	expect(labels(row({ status: "cooked" }))).toEqual(["View recipe"])
	// A quick meal ("Leftovers") has no recipe to view.
	expect(labels(row({ status: "cooked", recipeId: undefined }))).toEqual([])
	expect(labels(row({ status: "skipped" }))).toEqual([
		"Mark as cooked",
		"Back to plan",
		"Move to another day",
		"View recipe",
		"Remove from plan",
	])
	expect(labels(row({ status: "skipped", date: YESTERDAY }))).toEqual([
		"Mark as cooked",
		"Move to another day",
		"View recipe",
		"Remove from plan",
	])
	// A meal still to come cannot have been cooked: a skipped one only goes back to the plan.
	expect(labels(row({ status: "skipped", date: TOMORROW }))).toEqual([
		"Back to plan",
		"Move to another day",
		"View recipe",
		"Remove from plan",
	])
	expect(labels(row({ date: YESTERDAY }))).toEqual([
		"Mark as cooked",
		"Skip this meal",
		"Move to another day",
		"View recipe",
		"Remove from plan",
	])
	expect(labels(row({ alternatives: [alt] }))).toEqual([
		"Mark as cooked",
		"Skip this meal",
		"Swap this meal",
		"Move to another day",
		"View recipe",
		"Remove from plan",
	])
	expect(labels(row({ status: "suggested", date: TOMORROW }))).toEqual([
		"Keep this meal",
		"Skip this meal",
		"Move to another day",
		"View recipe",
		"Remove from plan",
	])
})

test("one dish of several is skipped and removed as a dish, and every write names it", () => {
	const dish = row({ key: "s1#d2", dishId: "d2", dishCount: 2, dishOrder: 1 })
	const menu = mealMenu(dish, TODAY)
	expect(menu.map((e) => e.label)).toContain("Skip this dish")
	expect(menu.map((e) => e.label)).toContain("Remove this dish")
	expect(menu.find((e) => e.label === "Skip this dish")).toMatchObject({
		action: "set_slot_status",
		input: { slotIds: ["s1"], action: "skip", dishId: "d2" },
	})
	expect(menu.find((e) => e.label === "Remove this dish")).toMatchObject({
		action: "remove_slot",
		input: { slotId: "s1", dishId: "d2", date: TODAY },
		destructive: true,
	})
})

test("every meal but a cooked one can move to another day, after Swap and before View recipe", () => {
	const kinds = (r: PlanMeal) => mealMenu(r, TODAY).map((entry) => entry.kind)
	for (const status of ["suggested", "planned", "skipped"] as const)
		for (const date of [YESTERDAY, TODAY, TOMORROW])
			expect(labels(row({ status, date }))).toContain("Move to another day")
	expect(labels(row({ status: "cooked" }))).not.toContain("Move to another day")
	expect(labels(row({ status: "cooked", date: TOMORROW }))).not.toContain("Move to another day")
	expect(kinds(row({ alternatives: [alt] })).slice(-4)).toEqual(["swap", "move", "view", "action"])
	// A quick meal has no recipe: Move sits right before Remove.
	expect(labels(row({ recipeId: undefined })).slice(-2)).toEqual([
		"Move to another day",
		"Remove from plan",
	])
})

test("a move to an empty place moves; onto a meal it swaps; onto a cooked meal or nowhere new it waits", () => {
	const here = { date: TODAY, mealType: "dinner" as const }
	const wednesday = { date: TOMORROW, mealType: "dinner" as const }
	const salmon = row({ key: "s2", slotId: "s2", title: "Salmon", date: TOMORROW })
	const second = row({ key: "s2#d9", slotId: "s2", title: "Rice", date: TOMORROW, dishOrder: 1 })
	const lunch = row({ key: "s3", slotId: "s3", title: "Bowl", date: TOMORROW, mealType: "lunch" })

	const empty = moveChoice("s1", here, wednesday, [row(), lunch])
	expect(empty).toEqual({ kind: "move" })
	expect(moveButtonLabel(empty)).toBe("Move")

	const taken = moveChoice("s1", here, wednesday, [row(), second, salmon, lunch])
	expect(taken).toMatchObject({ kind: "swap", with: { slotId: "s2", title: "Salmon" } })
	expect(moveButtonLabel(taken)).toBe("Swap with Salmon")

	expect(moveChoice("s1", here, here, [row()])).toEqual({ kind: "same" })
	expect(moveButtonLabel(moveChoice("s1", here, here, [row()]))).toBe("Move")
	const cooked = moveChoice("s1", here, wednesday, [{ ...salmon, status: "cooked" }])
	expect(cooked).toEqual({ kind: "cooked" })
})

test("filters: options come from what is in view; OR within a group, AND across groups", () => {
	const rows = [
		row({ key: "a", mealType: "dinner", status: "planned" }),
		row({ key: "b", mealType: "lunch", status: "suggested" }),
		row({ key: "c", mealType: "dinner", status: "suggested" }),
		row({ key: "d", mealType: "breakfast", status: "cooked" }),
	]
	expect(filterOptions(rows)).toEqual({
		slot: ["breakfast", "lunch", "dinner"],
		status: ["suggested", "planned", "cooked"],
	})
	// Chosen, though nothing in view has them: still there to untick, in their own places.
	expect(filterOptions(rows, ["slot:snack", "status:skipped", "slot:lunch"])).toEqual({
		slot: ["breakfast", "lunch", "dinner", "snack"],
		status: ["suggested", "planned", "cooked", "skipped"],
	})
	const keys = (ids: string[]) => applyFilters(rows, parseFilters(ids.join(","))).map((r) => r.key)
	expect(keys([])).toEqual(["a", "b", "c", "d"])
	expect(keys(["slot:dinner"])).toEqual(["a", "c"])
	expect(keys(["slot:dinner", "slot:lunch"])).toEqual(["a", "b", "c"])
	expect(keys(["slot:dinner", "status:suggested"])).toEqual(["c"])
})

test("the filter parameter drops anything it does not know and writes back in a stable order", () => {
	const parsed = parseFilters("status:cooked,slot:dinner,slot:brunch,nonsense,slot:dinner")
	expect(parsed).toEqual(["slot:dinner", "status:cooked"])
	expect(serializeFilters(parsed)).toBe("slot:dinner,status:cooked")
	expect(serializeFilters([])).toBeUndefined()
})

test("the Plan's empty states: nothing planned, loose ends, filtered to nothing", () => {
	const past = [row({ key: "p", date: YESTERDAY })]
	const none = { rows: [], recentPast: [], filtered: false }
	expect(weekState(none).kind).toBe("empty")
	expect(weekState({ ...none, recentPast: past })).toEqual({ kind: "looseEnds", looseEnds: past })
	expect(weekState({ ...none, recentPast: past, filtered: true }).kind).toBe("filteredEmpty")
	expect(weekState({ ...none, rows: [row()] }).kind).toBe("meals")
})

test("loose ends are only past meals nobody marked", () => {
	const recentPast = [
		row({ key: "a", date: YESTERDAY }),
		row({ key: "b", date: YESTERDAY, status: "cooked" }),
	]
	const state = weekState({ rows: [], recentPast, filtered: false })
	expect(state.kind === "looseEnds" && state.looseEnds.map((r) => r.key)).toEqual(["a"])
})

test("adding a meal starts at tonight's dinner, or tomorrow's when tonight is spoken for", () => {
	expect(addMealDefault([], TODAY)).toEqual({ date: TODAY, mealType: "dinner" })
	expect(addMealDefault([row({ status: "skipped" })], TODAY)).toEqual({
		date: TODAY,
		mealType: "dinner",
	})
	expect(addMealDefault([row()], TODAY)).toEqual({ date: TOMORROW, mealType: "dinner" })
	expect(addMealDefault([row({ mealType: "lunch" })], TODAY)).toEqual({
		date: TODAY,
		mealType: "dinner",
	})
})

test("how it was goes to the dish it was said of; no answer is an answer too, and a note only goes when there is one", () => {
	const dish = row({ status: "cooked" })
	expect(feedbackOn(dish, "up")).toEqual({ slotId: "s1", dishId: "d1", sentiment: "up" })
	expect(feedbackOn(dish, null)).toEqual({ slotId: "s1", dishId: "d1", sentiment: "none" })
	expect(feedbackOn(row({ slotId: "s2", dishId: undefined }), "down", "Less salt")).toEqual({
		slotId: "s2",
		sentiment: "down",
		note: "Less salt",
	})
})

test("several suggestions are kept in one go, but none that is half decided or that somebody can't eat", () => {
	const later = (slotId: string, date: string, over: Partial<PlanMeal> = {}) =>
		row({ key: `${slotId}:${over.dishId ?? "d1"}`, slotId, date, status: "suggested", ...over })
	const clashes = [{ person: "Leo", allergy: "shellfish", ingredient: "prawns" }]
	const kept = keepable([
		row(),
		later("third", "2026-10-08"),
		later("first", TOMORROW),
		later("first", TOMORROW, { dishId: "d2" }),
		later("half", "2026-10-07"),
		later("half", "2026-10-07", { dishId: "d2", status: "skipped" }),
		later("prawns", "2026-10-09", { clashes }),
	])
	expect(kept.map((meal) => meal.slotId)).toEqual(["first", "third"])
	// Under the last of them; a single one is kept by itself.
	expect(keepAfter([later("third", "2026-10-08"), later("first", TOMORROW)])).toBe("2026-10-08")
	expect(keepAfter([later("first", TOMORROW)])).toBeUndefined()
})
