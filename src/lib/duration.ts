const DAY = 24 * 3600

/**
 * A length of time in words: "5 min", "1 hr 30 min", "2 hr", and to the second for a timer ("30 sec",
 * "2 min 30 sec"). From two days on in days ("2 days 6 hr"). The one formatter for cooking times (native
 * RecipeFormat.duration, which has no days yet).
 */
export function formatDuration(minutes: number): string {
	const total = Math.max(0, Math.round(minutes * 60))
	if (total >= 2 * DAY) {
		const hours = Math.round(total / 3600)
		const rest = hours % 24
		return `${Math.floor(hours / 24)} days${rest ? ` ${rest} hr` : ""}`
	}
	const hours = Math.floor(total / 3600)
	const mins = Math.floor((total % 3600) / 60)
	const secs = total % 60
	const parts: string[] = []
	if (hours) parts.push(`${hours} hr`)
	if (mins) parts.push(`${mins} min`)
	if (secs || parts.length === 0) parts.push(`${secs} sec`)
	return parts.join(" ")
}

/** A stated range: "3–4 min", "1–2 hr", "45 min–1 hr". Without a start, the length alone. */
export function formatDurationRange(from: number | undefined, to: number): string {
	const end = formatDuration(to)
	if (from === undefined || from <= 0 || from >= to) return end
	const start = formatDuration(from)
	if (start === end) return end
	const [amount, unit, ...more] = start.split(" ")
	return more.length === 0 && end.split(" ").length === 2 && end.endsWith(` ${unit}`)
		? `${amount}–${end}`
		: `${start}–${end}`
}
