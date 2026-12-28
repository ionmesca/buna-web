/**
 * The region this browser's languages name ("US", "GB"), or undefined when they name none: never a
 * guess. The person's own list often names one ("en-US") where the resolved locale says only "en".
 */
export function browserRegion(): string | undefined {
	const tags = [...navigator.languages, navigator.language]
	tags.push(Intl.DateTimeFormat().resolvedOptions().locale)
	for (const tag of tags) {
		try {
			const { region } = new Intl.Locale(tag)
			if (region) return region
		} catch {
			// Not a language tag this browser can read.
		}
	}
	return undefined
}
