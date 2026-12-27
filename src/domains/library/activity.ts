// The Activity list's rules (pure; native ActivityListView): day groups newest first, titled
// Today, Yesterday, then the weekday and date (with the year once it is another year), and the
// short "how long ago" each row carries; which rows are the Library's, and who a row names. Native
// shows the household's whole audit feed verbatim (shopping toggles, calendar upserts, seed
// scripts); the web keeps to the Library its empty state promises.
import type { ActivityItem } from "./types"

export interface ActivityDay {
	/** The local day's start (ms). */
	key: number
	title: string
	items: ActivityItem[]
}

const DAY = 86_400_000

/** The Library's own changes: recipes (cooks included), collections, and what is filed in them. */
const LIBRARY_KINDS: ReadonlySet<string> = new Set(["recipe", "collection", "collectionMember"])

/** And whatever the person's own agent changed, on the plan or the list too: this is where they see it. */
export const isLibraryActivity = (item: Pick<ActivityItem, "entityType" | "undo">): boolean =>
	item.undo !== undefined || (item.entityType !== undefined && LIBRARY_KINDS.has(item.entityType))

/** The backend's own writers (the reader names a blank actor "someone"), and a lowercase machine
 *  slug ("e2e-seed", "nightly_job"). */
const NOBODY: ReadonlySet<string> = new Set(["system", "unknown", "someone", "user"])
const MACHINE = /^[a-z0-9]+(?:[-_][a-z0-9]+)+$/

/** Who a row names: a person or a connected app as the feed names them, Buna for the agent, and
 *  nobody for the backend's own writes, so that row shows only its time. */
export function activityActor(actor: string): string | undefined {
	const name = actor.trim()
	if (name === "agent") return "Buna"
	if (!name || NOBODY.has(name.toLowerCase()) || MACHINE.test(name)) return undefined
	return name
}

const startOfDay = (at: number) => {
	const date = new Date(at)
	date.setHours(0, 0, 0, 0)
	return date.getTime()
}

const THIS_YEAR = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" })
const OTHER_YEAR = new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" })

/** "Today", "Yesterday", "Saturday, October 4", or "October 4, 2025" in another year. */
export function dayTitle(day: number, now: number): string {
	const today = startOfDay(now)
	if (day === today) return "Today"
	if (day === startOfDay(today - DAY / 2)) return "Yesterday"
	const sameYear = new Date(day).getFullYear() === new Date(now).getFullYear()
	return (sameYear ? THIS_YEAR : OTHER_YEAR).format(day)
}

/** The feed grouped by local day, newest day first and newest first inside each. */
export function activityDays(items: ActivityItem[], now: number): ActivityDay[] {
	const days = new Map<number, ActivityItem[]>()
	for (const item of items) {
		const key = startOfDay(item.createdAt)
		days.set(key, [...(days.get(key) ?? []), item])
	}
	return [...days.entries()]
		.sort(([a], [b]) => b - a)
		.map(([key, dayItems]) => ({
			key,
			title: dayTitle(key, now),
			items: dayItems.sort((a, b) => b.createdAt - a.createdAt),
		}))
}

/** "Just now", "5 min ago", "3 h ago", "2 days ago", then the date ("Oct 4"). */
export function relativeTime(at: number, now: number): string {
	const minutes = Math.floor(Math.max(0, now - at) / 60_000)
	if (minutes < 1) return "Just now"
	if (minutes < 60) return `${minutes} min ago`
	const hours = Math.floor(minutes / 60)
	if (hours < 24) return `${hours} h ago`
	const days = Math.floor(hours / 24)
	if (days < 7) return days === 1 ? "1 day ago" : `${days} days ago`
	return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(at)
}
