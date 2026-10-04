// What "Bring a few recipes" sends. Pure.

const LINK = /https?:\/\/[^\s<>"']+/giu

/**
 * Up to three links become three imports; text with no link is one recipe typed out. Trailing
 * punctuation a sentence leaves on a link is not part of it.
 */
export function splitBrought(text: string): Array<{ url: string } | { preExtractedText: string }> {
	const trimmed = text.trim()
	if (!trimmed) return []
	const links = [
		...new Set((trimmed.match(LINK) ?? []).map((link) => link.replace(/[.,;:!?)]+$/u, ""))),
	]
	if (links.length > 0) return links.slice(0, 3).map((url) => ({ url }))
	return [{ preExtractedText: trimmed }]
}

/** The ask behind "Let Buna find some", with what the table keeps off. */
export function findAsk(keepOff: readonly string[]): string {
	const ask = "Find and save 3 dinners we’d like, then plan the next 3 days."
	return keepOff.length > 0 ? `${ask} ${keepOff.map((line) => `${line}.`).join(" ")}` : ask
}

/** The field after Bring these: only what failed to start, one per line, so Retry is pressing it
 * again. */
export function stillToBring(
	brought: ReturnType<typeof splitBrought>,
	failed: readonly boolean[],
): string {
	return brought
		.filter((_, index) => failed[index])
		.map((input) => ("url" in input ? input.url : input.preExtractedText))
		.join("\n")
}
