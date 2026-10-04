// The Pantry tab's pure rules (no React, no backend): its two groups, and the fingerprint that
// remembers a dismissed "Already in your pantry" notice for one set of staples.

export type Confidence = "staple" | "usual"

/** The Pantry tab's two groups, staples first; an empty group is left out. */
export function pantryGroups<T extends { confidence: Confidence }>(
	items: T[],
): Array<{ id: Confidence; title: string; items: T[] }> {
	const groups = [
		{
			id: "staple" as const,
			title: "Staples",
			items: items.filter((i) => i.confidence === "staple"),
		},
		{
			id: "usual" as const,
			title: "Usually have",
			items: items.filter((i) => i.confidence === "usual"),
		},
	]
	return groups.filter((group) => group.items.length > 0)
}

/** A stable fingerprint of one set of excluded staples (FNV-1a over the sorted ids). */
export function exclusionDigest(ids: string[]): string {
	let hash = 0xcbf29ce484222325n
	for (const byte of new TextEncoder().encode([...ids].sort().join("\n")))
		hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n)
	return hash.toString(16)
}
