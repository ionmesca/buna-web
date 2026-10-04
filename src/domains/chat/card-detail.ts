// A result card's detail line (native VoiceModeChat's result subtitle): the backend's subtitle, or
// the meal and its day when it wrote none, then the reason. A day on the wire (2026-10-04) reads as
// a short weekday, as native's shortDate does, wherever it appears in the line.
import type { ChatResult } from "./rules"

const ISO_DAY = /\b(\d{4})-(\d{2})-(\d{2})\b/g

/** "Sun" for 2026-10-04 (in `locale`), or the text unchanged when it isn't a real day. */
function shortDay(year: string, month: string, day: string, locale?: string): string | null {
	const date = new Date(Number(year), Number(month) - 1, Number(day))
	if (date.getMonth() !== Number(month) - 1 || date.getDate() !== Number(day)) return null
	return new Intl.DateTimeFormat(locale, { weekday: "short" }).format(date)
}

const readable = (text: string, locale?: string) =>
	text.replace(
		ISO_DAY,
		(whole, y: string, m: string, d: string) => shortDay(y, m, d, locale) ?? whole,
	)

const capitalized = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

export function resultDetail(
	result: Pick<ChatResult, "subtitle" | "reason" | "mealType" | "date">,
	locale?: string,
): string {
	const parts: string[] = []
	if (result.subtitle) parts.push(result.subtitle)
	else if (result.mealType && result.date)
		parts.push(`${capitalized(result.mealType)} ${result.date}`)
	if (result.reason) parts.push(result.reason)
	return readable(parts.join(" · "), locale)
}
