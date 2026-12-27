/** A food's name as the picture index spells it: "Crème fraîche (full fat)" → "creme fraiche". */
export const nameKey = (name: string): string =>
	name
		.toLowerCase()
		.replace(/\([^)]*\)/g, " ")
		.normalize("NFKD")
		.replace(/[\u0300-\u036f'’]/g, "")
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim()
