// The Plan's edge parse: one odd slot never blanks the Plan, and unreadable alternatives keep the
// positions the backend swaps by.
import { expect, test } from "vitest"
import {
	calendarHistorySchema,
	pickableRecipeSchema,
	recipePageSchema,
	upcomingCalendarSchema,
} from "./plan"

test("a slot without an id is dropped and the rest survive", () => {
	const parsed = upcomingCalendarSchema.parse({
		householdId: "h",
		slots: [{ date: "2026-10-05" }, { _id: "s1", date: "2026-10-05", status: 7, title: "Soup" }],
	})
	expect(parsed.slots).toHaveLength(1)
	expect(parsed.slots[0]).toMatchObject({ _id: "s1", title: "Soup", status: undefined })
})

test("an unreadable alternative becomes null in place", () => {
	const parsed = upcomingCalendarSchema.parse({
		slots: [
			{
				_id: "s1",
				alternativesResolved: [{ title: "no id" }, { recipeId: "r2", title: "Salad" }],
				dishesResolved: "garbage",
			},
		],
	})
	expect(parsed.slots[0]?.alternativesResolved).toEqual([null, { recipeId: "r2", title: "Salad" }])
	expect(parsed.slots[0]?.dishesResolved).toBeUndefined()
})

test("history keeps its days; recipe pages drop archived and malformed rows", () => {
	expect(
		calendarHistorySchema.parse({ days: [{ date: "2026-10-04", slots: [{ _id: "s" }] }] }).days[0]
			?.slots,
	).toHaveLength(1)
	const page = recipePageSchema.parse({
		recipes: [
			{ _id: "r1", title: "Soup" },
			{ _id: "r2", title: "Old", deletedAt: 5 },
			{ _id: "r3" },
		],
		hasMore: true,
		cursor: "c",
	})
	expect(page.recipes.map((r) => r._id)).toEqual(["r1"])
})

test("plan rows and the add-meal sheet draw the small photo copy while it matches the photo", () => {
	const photo = "https://files.example/photo.jpg"
	const thumb = "https://files.example/thumb.webp"
	const [slot] = upcomingCalendarSchema.parse({
		slots: [{ _id: "s1", recipe: { _id: "r1", title: "Dal", imageUrl: photo, thumbUrl: thumb } }],
	}).slots
	expect(slot?.recipe).toMatchObject({ imageUrl: thumb, drawn: false })
	const pick = (fields: Record<string, string>) =>
		pickableRecipeSchema.parse({ _id: "r1", title: "Dal", imageUrl: photo, ...fields }).imageUrl
	expect(pick({ thumbUrl: thumb })).toBe(thumb)
	expect(pick({ thumbUrl: thumb, thumbSourceUrl: photo })).toBe(thumb)
	expect(pick({ thumbUrl: thumb, thumbSourceUrl: "https://files.example/old.jpg" })).toBe(photo)
	expect(pick({})).toBe(photo)
	const without = pickableRecipeSchema.parse({ _id: "r1", title: "Dal", thumbUrl: thumb })
	expect(without).toMatchObject({ imageUrl: thumb, drawn: true })
})
