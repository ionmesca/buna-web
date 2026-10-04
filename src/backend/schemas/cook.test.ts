// Cook's edge parse is lenient where native is: an unknown readiness reads as none instead of
// failing the page, a malformed timer or implicit supply is dropped alone, and a missing recipe is null.
import { expect, test } from "vitest"
import { cookLogsSchema, cookRecipeAnswer, upcomingCalendarSchema } from "./cook"

test("a recipe parses with defaults, dropping only what is malformed", () => {
	const recipe = cookRecipeAnswer.parse({
		_id: "recipes_1",
		title: "Banana pancakes",
		importReadiness: "verified_by_robots",
		steps: [
			{ text: "Mash.", timers: [{ id: "a", label: "Rest", durationMinutes: 5 }, { id: "b" }] },
			{},
		],
		preparation: { implicitUses: [{ name: "Cooking water", stepIndex: 1 }, { stepIndex: 2 }] },
		extra: "kept",
	})
	expect(recipe).toMatchObject({
		title: "Banana pancakes",
		importReadiness: undefined,
		ingredients: [],
		implicitUses: [{ name: "Cooking water", stepIndex: 1 }],
		extra: "kept",
	})
	expect(recipe?.steps.map((s) => [s.text, s.timers.length])).toEqual([
		["Mash.", 1],
		["", 0],
	])
	expect(cookRecipeAnswer.parse(null)).toBeNull()
})

test("calendar slots and cook logs keep the rows that parse", () => {
	const calendar = upcomingCalendarSchema.parse({
		slots: [{ _id: "s1", status: "accepted", dishes: [{ dishId: "d1" }] }, { nope: true }],
	})
	expect(calendar.slots.map((s) => s._id)).toEqual(["s1"])
	const logs = cookLogsSchema.parse({
		events: [{ _id: "l1", eventType: "manual", occurredAt: 1, note: "More salt" }, { _id: 2 }],
	})
	expect(logs.events.map((e) => e.note)).toEqual(["More salt"])
})
