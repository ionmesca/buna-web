/**
 * A length of time in words: "5 min", "1 hr 30 min", "2 hr", and to the second for a timer ("30 sec",
 * "2 min 30 sec"). The one formatter for cooking times (native RecipeFormat.duration).
 */
export function formatDuration(minutes: number): string {
	const total = Math.max(0, Math.round(minutes * 60))
	const hours = Math.floor(total / 3600)
	const mins = Math.floor((total % 3600) / 60)
	const secs = total % 60
	const parts: string[] = []
	if (hours) parts.push(`${hours} hr`)
	if (mins) parts.push(`${mins} min`)
	if (secs || parts.length === 0) parts.push(`${secs} sec`)
	return parts.join(" ")
}
