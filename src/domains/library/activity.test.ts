// The Activity list's day groups and times (native ActivityListView), and the feed's edge reader.
import { expect, test } from "vitest"
import { activityDays, relativeTime } from "./activity"
import { readActivityPage } from "./reads"
import type { ActivityItem } from "./types"

const at = (day: number, hour: number, month = 9, year = 2026) =>
	new Date(year, month, day, hour).getTime()
const NOW = at(4, 15)
const item = (id: string, createdAt: number): ActivityItem => ({
	id,
	actor: "Ana",
	summary: id,
	createdAt,
	canRestore: false,
})

test("days run newest first, titled Today, Yesterday, a weekday, then a date with its year", () => {
	const days = activityDays(
		[
			item("older", at(30, 9, 8)),
			item("morning", at(4, 9)),
			item("afternoon", at(4, 14)),
			item("yesterday", at(3, 20)),
			item("last year", at(4, 9, 9, 2025)),
		],
		NOW,
	)
	expect(days.map((day) => day.title)).toEqual([
		"Today",
		"Yesterday",
		"Wednesday, September 30",
		"October 4, 2025",
	])
	expect(days[0]?.items.map((entry) => entry.id)).toEqual(["afternoon", "morning"])
})

test("each row says how long ago, then the date after a week", () => {
	expect(relativeTime(NOW - 20_000, NOW)).toBe("Just now")
	expect(relativeTime(NOW - 5 * 60_000, NOW)).toBe("5 min ago")
	expect(relativeTime(NOW - 3 * 3_600_000, NOW)).toBe("3 h ago")
	expect(relativeTime(at(3, 9), NOW)).toBe("1 day ago")
	expect(relativeTime(at(1, 9), NOW)).toBe("3 days ago")
	expect(relativeTime(at(20, 9, 8), NOW)).toBe("Sep 20")
})

test("the feed reader drops rows with no id or time, names the unnamed, and offers Restore only on collections", () => {
	const page = readActivityPage({
		items: [
			{
				id: "a1",
				actor: "Ana",
				summary: "Deleted Soups",
				entityType: "collection",
				entityId: "c1",
				createdAt: 3,
				canRestore: true,
				runId: "run-1",
			},
			{
				id: "a2",
				actor: "",
				summary: "",
				entityType: "recipe",
				createdAt: 2,
				canRestore: true,
				reason: " ",
			},
			{ id: "a3", summary: "No time" },
			{ summary: "No id", createdAt: 1 },
			"not a row",
		],
		hasMore: true,
		cursor: "next",
	})
	expect(page.items).toEqual([
		{
			id: "a1",
			actor: "Ana",
			summary: "Deleted Soups",
			entityType: "collection",
			entityId: "c1",
			createdAt: 3,
			canRestore: true,
			runId: "run-1",
		},
		{
			id: "a2",
			actor: "someone",
			summary: "Made a change",
			entityType: "recipe",
			createdAt: 2,
			canRestore: false,
		},
	])
	expect(page.cursor).toBe("next")
	expect(readActivityPage({ items: [], hasMore: false, cursor: "stale" }).cursor).toBeNull()
})
