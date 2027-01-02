// A recipe's cuisine is free text, so "italian" and "Italian" are one cuisine, with one name. In a file of its own
// because every recipe read needs it; the dishes (cuisines.ts) load with the Library's filter. Pure.

/**
 * The one name of a cuisine, however a recipe writes it: "middle-eastern" is Middle Eastern, "Italian-inspired" is
 * Italian. Empty for a word that says there is none.
 */
export const cuisineName = (written: string): string =>
	written
		.replace(/[\s-]+/g, " ")
		.trim()
		.replace(/ (inspired|style)$|^(none|other|unknown|n\/a)$/i, "")
		.replace(/(^|[ /])\p{Ll}/gu, (start) => start.toLocaleUpperCase())
