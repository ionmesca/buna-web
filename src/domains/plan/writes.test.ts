// Plan write payloads (native PlanWrites + PlanViewModel.addMealArgs/removeDishArgs): a new meal
// claims an empty day and slot with expectAbsent; a day and slot that already hold food gain
// another dish, echoing the ones there by id with the version they were read at; a write that
// cannot address every dish refuses instead of deleting food it never saw. Optimistic patches show
// a decision on the calendar's live answer until the backend's own answer arrives.
import { expect, test } from "vitest"
import { patchCalendar, patchHistory, slotAfter } from "./optimistic"
import { rowsFromSlot, type WireSlot } from "./rows"
import { addMealCall, moveSummary, movesFor, removeDishCall } from "./writes"

const TUE = "2026-10-06"
const tuesdayDinner = (
	dishes: Array<{
		dishId: string
		title: string
		recipeId?: string
		allergyClashes?: WireSlot["allergyClashes"]
	}>,
): WireSlot => ({
	_id: "s1",
	_creationTime: 10,
	updatedAt: 77,
	date: TUE,
	mealType: "dinner",
	status: "accepted",
	...(dishes.length === 1
		? { recipe: { _id: dishes[0]?.recipeId, title: dishes[0]?.title } }
		: {
				dishesResolved: dishes.map((d) => ({
					...d,
					recipe: d.recipeId ? { _id: d.recipeId, title: d.title } : undefined,
				})),
			}),
	dishes: dishes.map((d) => ({ dishId: d.dishId })),
})

test("an empty day and slot gets a new accepted meal that refuses to overwrite one", () => {
	expect(addMealCall({ date: TUE, mealType: "dinner", recipeId: "r1" }, [])).toEqual({
		kind: "insert",
		args: {
			slot: { date: TUE, mealType: "dinner", status: "accepted", recipeId: "r1" },
			actor: "user",
			expectAbsent: true,
		},
	})
	expect(addMealCall({ date: TUE, mealType: "lunch", title: "Leftovers" }, [])).toMatchObject({
		args: { slot: { title: "Leftovers" } },
	})
})

test("a taken day and slot gains another dish, echoing the ones there by id", () => {
	const occupants = rowsFromSlot(tuesdayDinner([{ dishId: "a", title: "Tacos", recipeId: "r1" }]))
	expect(addMealCall({ date: TUE, mealType: "dinner", title: "Salad" }, occupants)).toEqual({
		kind: "append",
		args: {
			slotId: "s1",
			expectedVersion: 77,
			actor: "user",
			slot: {
				date: TUE,
				mealType: "dinner",
				status: "accepted",
				dishes: [{ dishId: "a", recipeId: "r1" }, { title: "Salad" }],
			},
		},
	})
})

test("a dinner comes in the place of a skipped one, and does not bring it back", () => {
	const skipped = {
		...tuesdayDinner([{ dishId: "a", title: "Tacos", recipeId: "r1" }]),
		status: "skipped",
	}
	const call = addMealCall({ date: TUE, mealType: "dinner", title: "Salad" }, rowsFromSlot(skipped))
	expect(call).toMatchObject({
		kind: "append",
		args: { slotId: "s1", slot: { status: "accepted", dishes: [{ title: "Salad" }] } },
	})
})

test("an add that cannot address every dish already there refuses, and so does a ninth dish", () => {
	const legacy = rowsFromSlot({ ...tuesdayDinner([{ dishId: "legacy", title: "Stew" }]) })
	expect(addMealCall({ date: TUE, mealType: "dinner", title: "Bread" }, legacy)).toEqual({
		kind: "refuse",
		message: "Couldn't add to that meal. Refresh and try again.",
	})
	const eight = rowsFromSlot(
		tuesdayDinner(Array.from({ length: 8 }, (_, i) => ({ dishId: `d${i}`, title: `Dish ${i}` }))),
	)
	expect(addMealCall({ date: TUE, mealType: "dinner", title: "More" }, eight)).toEqual({
		kind: "refuse",
		message: "That meal already has 8 dishes.",
	})
})

test("removing one dish rewrites the meal with the others, or refuses when one is unreadable", () => {
	const rows = rowsFromSlot(
		tuesdayDinner([
			{ dishId: "a", title: "Tacos", recipeId: "r1" },
			{ dishId: "b", title: "Rice" },
		]),
	)
	const [, rice] = rows
	if (!rice) throw new Error("no rice row")
	expect(removeDishCall(rice, rows)).toEqual({
		slotId: "s1",
		expectedVersion: 77,
		actor: "user",
		slot: { date: TUE, mealType: "dinner", dishes: [{ dishId: "a", recipeId: "r1" }] },
	})
	expect(removeDishCall(rice, rows.slice(1))).toBeNull()
})

test("deciding one dish changes only that dish on screen; deciding the meal changes every dish", () => {
	const slot = tuesdayDinner([
		{ dishId: "a", title: "Tacos" },
		{ dishId: "b", title: "Rice" },
	])
	const one = slotAfter(slot, { kind: "status", action: "cook", dishId: "b" })
	expect(one?.dishesResolved?.map((d) => d?.status)).toEqual([undefined, "cooked"])
	const all = slotAfter(slot, { kind: "status", action: "skip" })
	expect(all?.status).toBe("skipped")
	expect(all?.dishesResolved?.map((d) => d?.status)).toEqual(["skipped", "skipped"])
	const uncooked = slotAfter(
		{ ...slot, selectedAlternativeIndex: 1 },
		{ kind: "status", action: "uncook" },
	)
	expect(uncooked?.status).toBe("swapped")
})

test("a swap shows the alternative at once; a removal hides the meal or just the dish", () => {
	const slot: WireSlot = {
		...tuesdayDinner([{ dishId: "a", title: "Tacos", recipeId: "r1" }]),
		status: "proposed",
		alternativesResolved: [{ recipeId: "r9", title: "Tofu bowl", imageUrl: "https://x/t.jpg" }],
	}
	const swapped = slotAfter(slot, { kind: "swap", alternativeIndex: 0 })
	expect(swapped).toMatchObject({
		status: "swapped",
		selectedAlternativeIndex: 0,
		recipe: { _id: "r9", title: "Tofu bowl", imageUrl: "https://x/t.jpg" },
	})
	expect(slotAfter(slot, { kind: "remove" })).toBeNull()
	const two = tuesdayDinner([
		{ dishId: "a", title: "Tacos" },
		{ dishId: "b", title: "Rice" },
	])
	const left = slotAfter(two, { kind: "remove", dishId: "a" })
	expect(rowsFromSlot(left as WireSlot).map((r) => r.title)).toEqual(["Rice"])
})

test("a yes, a swap and a removal take the allergy warning along with the dish it was on", () => {
	const allergyClashes = [{ person: "Mia", allergy: "peanut", ingredient: "2 tbsp Peanut butter" }]
	const clashes = (change: Parameters<typeof slotAfter>[1], slot: WireSlot) =>
		rowsFromSlot(slotAfter(slot, change) as WireSlot).map((row) => row.clashes)
	const one: WireSlot = {
		...tuesdayDinner([{ dishId: "a", title: "Satay", recipeId: "r1" }]),
		allergyClashes,
		alternativesResolved: [{ recipeId: "r9", title: "Tofu bowl" }],
	}
	expect(clashes({ kind: "fine" }, one)).toEqual([undefined])
	expect(clashes({ kind: "swap", alternativeIndex: 0 }, one)).toEqual([undefined])
	const two = tuesdayDinner([
		{ dishId: "a", title: "Satay", allergyClashes },
		{ dishId: "b", title: "Rice" },
	])
	expect(clashes({ kind: "fine", dishId: "a" }, two)).toEqual([undefined, undefined])
	expect(clashes({ kind: "remove", dishId: "a" }, two)).toEqual([undefined])
	expect(clashes({ kind: "remove", dishId: "b" }, two)).toEqual([allergyClashes])
})

test("patches touch only the named slot, in the upcoming window and in History alike", () => {
	const other: WireSlot = { _id: "s2", date: TUE, mealType: "lunch", title: "Soup" }
	const upcoming = { slots: [tuesdayDinner([{ dishId: "a", title: "Tacos" }]), other] }
	const next = patchCalendar(upcoming, "s1", { kind: "status", action: "cook" })
	expect(next.slots.map((s) => s.status)).toEqual(["cooked", undefined])
	expect(next.slots[1]).toBe(other)
	const history = {
		days: [{ date: TUE, slots: [tuesdayDinner([{ dishId: "a", title: "Tacos" }])] }],
	}
	expect(patchHistory(history, "s1", { kind: "remove" }).days[0]?.slots).toEqual([])
})

test("a move sends one step; a swap sends both directions in one call, never an overwrite", () => {
	const mon = { date: "2026-10-05", mealType: "dinner" as const }
	const wed = { date: "2026-10-07", mealType: "dinner" as const }
	expect(movesFor(mon, wed, { kind: "move" })).toEqual([
		{ fromDate: mon.date, fromMealType: "dinner", toDate: wed.date, toMealType: "dinner" },
	])
	const other = rowsFromSlot(tuesdayDinner([{ dishId: "a", title: "Salmon" }]))[0]
	if (!other) throw new Error("no row")
	expect(movesFor(mon, wed, { kind: "swap", with: other })).toEqual([
		{ fromDate: mon.date, fromMealType: "dinner", toDate: wed.date, toMealType: "dinner" },
		{ fromDate: wed.date, fromMealType: "dinner", toDate: mon.date, toMealType: "dinner" },
	])
	expect(movesFor(mon, mon, { kind: "same" })).toEqual([])
	expect(movesFor(mon, wed, { kind: "cooked" })).toEqual([])
})

test("the receipt names the day, the meal, or both, only as much as the move changed", () => {
	const today = "2026-10-05"
	const dinner = (date: string) => ({ date, mealType: "dinner" as const })
	expect(moveSummary(dinner(today), dinner("2026-10-07"), "move", today)).toBe("Moved to Wednesday")
	expect(moveSummary(dinner("2026-10-07"), dinner(today), "move", today)).toBe("Moved to today")
	expect(moveSummary(dinner(today), dinner("2026-10-07"), "swap", today)).toBe(
		"Swapped today and Wednesday",
	)
	const lunch = { date: today, mealType: "lunch" as const }
	expect(moveSummary(dinner(today), lunch, "move", today)).toBe("Moved to lunch")
	expect(moveSummary(dinner(today), lunch, "swap", today)).toBe("Swapped dinner and lunch")
	const tomorrowLunch = { date: "2026-10-06", mealType: "lunch" as const }
	expect(moveSummary(dinner(today), tomorrowLunch, "move", today)).toBe("Moved to tomorrow lunch")
})

test("a move shows the meal on its new day and meal at once, in both calendar reads", () => {
	const slot = tuesdayDinner([{ dishId: "a", title: "Soup" }])
	const moved = { kind: "move" as const, date: "2026-10-08", mealType: "lunch" }
	expect(slotAfter(slot, moved)).toMatchObject({ _id: "s1", date: "2026-10-08", mealType: "lunch" })
	const upcoming = patchCalendar({ slots: [slot] }, "s1", moved)
	expect(rowsFromSlot(upcoming.slots[0] as WireSlot)[0]).toMatchObject({
		date: "2026-10-08",
		mealType: "lunch",
	})
	const history = patchHistory({ days: [{ date: TUE, slots: [slot] }] }, "s1", moved)
	expect(history.days[0]?.slots[0]).toMatchObject({ date: "2026-10-08" })
})
