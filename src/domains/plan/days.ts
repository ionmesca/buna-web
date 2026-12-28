// Plan's calendar days (pure). The backend stores meals on bare "YYYY-MM-DD" days, and the Plan
// reads them on the person's local wall clock (native PlanDate): Today is the local day, and
// queries always pass an explicit local range, because the backend's own default is UTC. Day
// arithmetic runs on calendar fields at UTC noon, so a daylight-saving change never adds or loses
// a day.

/** A calendar day, "YYYY-MM-DD", in the household's local reading. */
export type Day = string

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const MONTHS = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
]

const pad = (n: number) => String(n).padStart(2, "0")

/** The local calendar day an instant falls on. */
export function dayOf(ms: number): Day {
	const date = new Date(ms)
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function noonUtc(day: Day): Date {
	const [y, m, d] = day.split("-").map(Number)
	return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12))
}

export function addDays(day: Day, n: number): Day {
	const date = noonUtc(day)
	date.setUTCDate(date.getUTCDate() + n)
	return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

/** Whole days from `a` to `b` (negative when `b` is earlier). */
export function daysBetween(a: Day, b: Day): number {
	return Math.round((noonUtc(b).getTime() - noonUtc(a).getTime()) / 86_400_000)
}

/** Sunday 0 to Saturday 6, as `Date` counts them. */
export const weekdayOf = (day: Day): number => noonUtc(day).getUTCDay()

const weekday = (day: Day) => WEEKDAYS[weekdayOf(day)] ?? ""

/** "Today", "Tomorrow", "Yesterday", else the weekday ("Thursday"). */
export function relativeDay(day: Day, today: Day): string {
	switch (daysBetween(today, day)) {
		case 0:
			return "Today"
		case 1:
			return "Tomorrow"
		case -1:
			return "Yesterday"
		default:
			return weekday(day)
	}
}

/** "Mon 5 October": the Today group's date line. */
export function dayDate(day: Day): string {
	const date = noonUtc(day)
	return `${weekday(day).slice(0, 3)} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`
}

/** "5 October": a History day's subtitle (its title already names the weekday). */
export function monthDay(day: Day): string {
	const date = noonUtc(day)
	return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`
}

/** "Tuesday 29 December": a day by itself. */
export const fullDay = (day: Day): string => `${weekday(day)} ${monthDay(day)}`

/** "Monday" for 1, as `Date` counts them. */
export const weekdayName = (number: number): string => WEEKDAYS[number] ?? ""

/**
 * A meal's day in a row's subtitle: the relative word within a week, the date beyond it ("Tue 20
 * October"), since the web's window reaches 26 weeks and a bare weekday would be ambiguous.
 */
export function dayLabel(day: Day, today: Day): string {
	return Math.abs(daysBetween(today, day)) < 7 ? relativeDay(day, today) : dayDate(day)
}
