// Cook's edge parse is lenient where native is: an unknown readiness reads as none instead of
// failing the page, a malformed timer or preparation use is dropped alone, a preparation graph
// counts only while its status says fresh, and a missing recipe is null.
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
		preparationStatus: { available: true, valid: true, stale: false },
		extra: "kept",
	})
	expect(recipe).toMatchObject({
		title: "Banana pancakes",
		importReadiness: undefined,
		ingredients: [],
		preparation: {
			ingredientUses: [],
			implicitUses: [{ name: "Cooking water", stepIndex: 1 }],
		},
		extra: "kept",
	})
	expect(recipe?.steps.map((s) => [s.text, s.timers.length])).toEqual([
		["Mash.", 1],
		["", 0],
	])
	expect(cookRecipeAnswer.parse(null)).toBeNull()
})

test("a stale, invalid or unreported preparation graph is set aside", () => {
	const graph = { implicitUses: [{ name: "Oil", stepIndex: 0 }] }
	const parse = (preparationStatus?: unknown) =>
		cookRecipeAnswer.parse({ _id: "r", preparation: graph, preparationStatus })?.preparation
	expect(parse({ available: true, valid: true, stale: false })).toBeDefined()
	expect(parse({ available: true, valid: true, stale: true })).toBeUndefined()
	expect(parse({ available: true, valid: false, stale: false })).toBeUndefined()
	expect(parse(undefined)).toBeUndefined()
	expect(parse("junk")).toBeUndefined()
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

test("the dish's picture is the screen-sized copy of its photo, or the one drawn for it", () => {
	const face = (pictures: Record<string, unknown>) => {
		const { imageUrl, drawn } = cookRecipeAnswer.parse({ _id: "r", ...pictures }) ?? {}
		return { imageUrl, drawn }
	}
	expect(face({ imageUrl: "photo", displayUrl: "small", displaySourceUrl: "photo" })).toEqual({
		imageUrl: "small",
		drawn: false,
	})
	// Made from a photo that has been replaced since.
	expect(face({ imageUrl: "new", displayUrl: "small", displaySourceUrl: "old" }).imageUrl).toBe(
		"new",
	)
	expect(face({ displayUrl: "drawn" })).toEqual({ imageUrl: "drawn", drawn: true })
	expect(face({ displayUrl: 7 })).toEqual({ imageUrl: undefined, drawn: false })
})
