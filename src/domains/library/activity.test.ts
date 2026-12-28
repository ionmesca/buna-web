// Activity's days, what counts as one go, the times, and the edge reader.
import { expect, test } from "vitest"
import { activityDays, inTab, whenLine } from "./activity"
import { readActivityPage } from "./activity-data"
import type { ActivityEvent } from "./types"

const at = (day: number, hour: number, minute = 0, month = 9, year = 2026) =>
	new Date(year, month, day, hour, minute).getTime()
const NOW = at(4, 15)

const ana = { kind: "member", name: "Ana", userId: "u1" } as const
const event = (id: string, when: number, over: Partial<ActivityEvent> = {}): ActivityEvent => ({
	id,
	at: when,
	who: ana,
	what: "listed",
	count: 1,
	dishes: [],
	names: [id],
	...over,
})
const dish = (title: string) => ({ recipeId: `r-${title}`, title })
const lines = (...events: ActivityEvent[]) => activityDays(events, NOW).flatMap((day) => day.events)

test("days run newest first: Today, Yesterday, a weekday with its date, then a date with its year", () => {
	const days = activityDays(
		[
			event("older", at(30, 9, 0, 8)),
			event("morning", at(4, 9)),
			event("afternoon", at(4, 14)),
			event("yesterday", at(3, 20)),
			event("last year", at(4, 9, 0, 9, 2025)),
		],
		NOW,
	)
	expect(days.map((day) => day.title)).toEqual([
		"Today",
		"Yesterday",
		"Wednesday 30 September",
		"4 October 2025",
	])
	expect(days[0]?.events.map((line) => line.id)).toEqual(["afternoon", "morning"])
})

test("things put on the list one by one are one line, and one that comes twice counts once", () => {
	const [line, ...rest] = lines(
		event("Limes", at(4, 14, 30)),
		event("Rice", at(4, 14, 10)),
		event("Limes again", at(4, 13, 50), { names: ["Limes"] }),
	)
	expect(rest).toEqual([])
	expect(line).toMatchObject({ id: "Limes", at: at(4, 14, 30), count: 2, names: ["Limes", "Rice"] })
})

test("an hour between them, midnight, another person, kind, collection or reason keeps lines apart", () => {
	const first = event("a", at(4, 14))
	const apart = (over: Partial<ActivityEvent>, when = at(4, 13, 50)) =>
		lines(first, event("b", when, over)).length
	expect(apart({})).toBe(1)
	expect(apart({}, at(4, 13))).toBe(2)
	expect(apart({ who: { kind: "member", name: "Leo", userId: "u2" } })).toBe(2)
	expect(apart({ who: { kind: "app", name: "Ana" } })).toBe(2)
	expect(apart({ what: "stocked" })).toBe(2)
	expect(apart({ collection: "Soups" })).toBe(2)
	expect(apart({ reason: "You ran out" })).toBe(2)
	const night = activityDays([event("a", at(4, 0, 5)), event("b", at(3, 23, 55))], NOW)
	expect(night.map((day) => day.events.length)).toEqual([1, 1])
})

test("what can be undone, or was, stays a line of its own, and so does a swap", () => {
	const pair = (over: Partial<ActivityEvent>) =>
		lines(event("a", at(4, 14), over), event("b", at(4, 13, 50), over)).length
	expect(pair({ undo: { runId: "r", state: "can" } })).toBe(2)
	expect(pair({ undo: { runId: "r", state: "done" } })).toBe(2)
	expect(pair({ what: "swapped", was: "Dal" })).toBe(2)
})

test("meals add up; the same dish moved twice is two lines", () => {
	const planned = (id: string, title: string, minute: number, over: Partial<ActivityEvent> = {}) =>
		event(id, at(4, 14, minute), {
			...{ what: "planned", names: [], mealType: "dinner", date: "2026-10-06" },
			dishes: [dish(title)],
			...over,
		})
	const [line, ...rest] = lines(
		planned("a", "Dal", 3),
		planned("b", "Tacos", 2, { date: "2026-10-07", count: 2 }),
	)
	expect(rest).toEqual([])
	expect(line).toMatchObject({ count: 3, mealType: "dinner", date: undefined })
	expect(line?.dishes.map(({ title }) => title)).toEqual(["Dal", "Tacos"])
	const moved = { what: "moved" } as const
	expect(lines(planned("a", "Dal", 3, moved), planned("b", "Dal", 2, moved))).toHaveLength(2)
})

test("a line says how long ago, and on an earlier day the time", () => {
	expect(whenLine(NOW - 20_000, NOW)).toBe("Just now")
	expect(whenLine(NOW + 20_000, NOW)).toBe("Just now")
	expect(whenLine(NOW - 5 * 60_000, NOW)).toBe("5 min ago")
	expect(whenLine(NOW - 3 * 3_600_000, NOW)).toBe("3 h ago")
	const clock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })
	expect(whenLine(at(3, 23, 10), NOW)).toBe(clock.format(at(3, 23, 10)))
})

test("People are the household's members, whoever they were; Agents are Buna and every app", () => {
	const kinds = (["member", "someone", "buna", "app"] as const).map((kind) =>
		event(kind, NOW, { who: { kind } }),
	)
	const shown = (tab?: "people" | "agents") =>
		kinds.filter((line) => inTab(line, tab)).map(({ id }) => id)
	expect(shown()).toHaveLength(4)
	expect(shown("people")).toEqual(["member", "someone"])
	expect(shown("agents")).toEqual(["buna", "app"])
})

test("the reader takes the small picture, and drops a line of another shape or an unknown kind", () => {
	const row = { at: 3, who: { kind: "member", name: "Ana", userId: "u1" }, count: 1, names: [] }
	const page = readActivityPage({
		items: [
			{
				...{ ...row, id: "a1", what: "cooked", reason: " " },
				dishes: [
					{ recipeId: "r1", title: "Dal", imageUrl: "big.jpg", thumbUrl: "small.webp" },
					{ recipeId: "r2", title: "Rice", imageUrl: "", thumbUrl: null },
					{ title: "Leftovers" },
				],
			},
			{ ...row, id: "a2", what: "taught the cat to cook", dishes: [] },
			{ ...row, id: "a3", what: "cooked", dishes: "none" },
			{ what: "cooked" },
			"not a row",
		],
		hasMore: true,
		cursor: "next",
	})
	expect(page.items).toHaveLength(1)
	expect(page.items[0]).toMatchObject({
		id: "a1",
		who: ana,
		dishes: [
			{ recipeId: "r1", title: "Dal", picture: "small.webp" },
			{ recipeId: "r2", title: "Rice", picture: undefined },
			{ recipeId: undefined, title: "Leftovers" },
		],
	})
	expect(page.items[0]?.reason).toBeUndefined()
	expect(page.cursor).toBe("next")
	expect(readActivityPage({ items: [], hasMore: false, cursor: "stale" }).cursor).toBeNull()
})
