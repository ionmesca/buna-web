// One food under the names people give it: "Large onions" and "onion" are the same thing in the
// pantry and on the shopping list. The backend's own fold (native matches it), pure and free of
// app imports, so a self-hosted Buna's backend uses it too.

// Slug dashes fold to spaces too, so a taxonomy slug ("olive-oil") meets the pantry's display name
// ("Olive oil"); native compares them raw and misses (decision 2026-10-04-s6-read-page-web).
export const normalizeName = (s: string) =>
	s.replace(/[-_]/g, " ").trim().toLowerCase().replace(/\s+/g, " ")

const QUALIFIERS =
	"extra virgin |fresh |organic |large |small |medium |whole |raw |dried |frozen |canned ".split(
		"|",
	)

/** The backend's plural fold, once: "-ies"→"-y", "-oes"→"-o", "-ses"/"-ches" kept, "-es"/"-s" off. */
function singular(value: string): string {
	if (value.endsWith("ies")) return `${value.slice(0, -3)}y`
	if (value.endsWith("oes")) return value.slice(0, -2)
	if (value.endsWith("ses") || value.endsWith("ches")) return value
	if (value.endsWith("es")) return value.slice(0, -2)
	if (value.endsWith("s") && !value.endsWith("ss")) return value.slice(0, -1)
	return value
}

/** The name without its first qualifier and its plural: what two spellings of one food share. */
export function dedupName(s: string): string {
	const value = normalizeName(s)
	const qualifier = QUALIFIERS.find((q) => value.startsWith(q))
	return normalizeName(singular(qualifier ? value.slice(qualifier.length) : value))
}
