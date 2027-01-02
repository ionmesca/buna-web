// What happened in the household, as Activity lists it (pure): grouped by day, newest first, with what
// somebody did in one go as one line, and when it was. The words are activity-words.ts.
import { type Day, dayOf, daysBetween, fullDay, monthDay, relativeDay } from "@/lib/days"
import type { ActivityEvent, ActivityKind, ActivityWho } from "./types"

/** What the page narrows to; none shows everything. */
export type ActivityTab = "people" | "agents"

export const byAgent = (who: ActivityWho): boolean => who.kind === "buna" || who.kind === "app"

export const inTab = (event: ActivityEvent, tab: ActivityTab | undefined): boolean =>
	tab === undefined || byAgent(event.who) === (tab === "agents")

const HOUR = 3_600_000

/** About a meal on the plan. The same dish twice is two meals, or one that went back and forth. */
const MEALS: ReadonlySet<ActivityKind> = new Set([
	"planned",
	"moved",
	"cleared",
	"confirmed",
	"skipped",
])

const dishKey = (dish: ActivityEvent["dishes"][number]) => dish.recipeId ?? dish.title

const sameDish = (a: ActivityEvent, b: ActivityEvent) =>
	a.dishes.some((one) => b.dishes.some((other) => dishKey(one) === dishKey(other)))

/** Things put on the list one by one, recipes saved in a row. What can be undone, or was, stays a line of
 *  its own, and so does a swap, which names both its dishes. */
const inOneGo = (newer: ActivityEvent, older: ActivityEvent): boolean =>
	newer.what === older.what &&
	newer.what !== "swapped" &&
	newer.who.kind === older.who.kind &&
	newer.who.userId === older.who.userId &&
	newer.who.name === older.who.name &&
	newer.who.mark === older.who.mark &&
	newer.collection === older.collection &&
	newer.reason === older.reason &&
	!newer.undo &&
	!older.undo &&
	!(MEALS.has(newer.what) && sameDish(newer, older))

const both = <T>(a: T, b: T): T | undefined => (a === b ? a : undefined)

function together(newer: ActivityEvent, older: ActivityEvent): ActivityEvent {
	const dishes = new Map([...newer.dishes, ...older.dishes].map((dish) => [dishKey(dish), dish]))
	const names = new Set([...newer.names, ...older.names])
	// Where each one is named, one that comes twice counts once.
	const named = [newer, older].every(
		(event) => event.count === event.dishes.length + event.names.length,
	)
	return {
		...newer,
		count: named && !MEALS.has(newer.what) ? dishes.size + names.size : newer.count + older.count,
		dishes: [...dishes.values()],
		names: [...names],
		mealType: both(newer.mealType, older.mealType),
		date: both(newer.date, older.date),
	}
}

export interface ActivityDay {
	day: Day
	title: string
	events: ActivityEvent[]
}

/** "Today", "Yesterday", "Tuesday 29 December", or "29 December 2025" in another year. */
export function dayTitle(day: Day, today: Day): string {
	const ago = daysBetween(day, today)
	if (ago === 0 || ago === 1) return relativeDay(day, today)
	const year = day.slice(0, 4)
	return year === today.slice(0, 4) ? fullDay(day) : `${monthDay(day)} ${year}`
}

/** By the reader's own day, newest first; lines less than an hour apart that belong together are one. */
export function activityDays(events: readonly ActivityEvent[], now: number): ActivityDay[] {
	const today = dayOf(now)
	const days: ActivityDay[] = []
	let last = 0
	for (const event of [...events].sort((a, b) => b.at - a.at)) {
		const day = dayOf(event.at)
		const open = days.at(-1)
		const newer = open?.events.at(-1)
		if (open?.day !== day) days.push({ day, title: dayTitle(day, today), events: [event] })
		else if (newer && last - event.at < HOUR && inOneGo(newer, event))
			open.events[open.events.length - 1] = together(newer, event)
		else open.events.push(event)
		last = event.at
	}
	return days
}

const CLOCK = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })

/** "Just now", "5 min ago", "3 h ago"; on an earlier day, which its group names, the time. */
export function whenLine(at: number, now: number): string {
	if (dayOf(at) !== dayOf(now)) return CLOCK.format(at)
	const minutes = Math.floor(Math.max(0, now - at) / 60_000)
	if (minutes < 1) return "Just now"
	return minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)} h ago`
}
