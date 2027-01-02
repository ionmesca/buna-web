// A recipe's cuisine is free text, so "italian" and "Italian" are one cuisine, with one name. In a file of its own
// because every recipe read needs it; the dishes (cuisines.ts) load with the Library's filter. Pure.

/** A tag by its one name, as the hosted backend writes them: "Quick" and "quick" are one. */
export const tagName = (written: string): string => written.trim().toLocaleLowerCase()

/**
 * The one name of a cuisine, however a recipe writes it: "middle-eastern" is Middle Eastern, "Italian-inspired" is
 * Italian. Empty for words that name none ("Other", "No cuisine", "Home-style").
 */
export const cuisineName = (written: string): string =>
	written
		.replace(/[\s-]+/g, " ")
		.trim()
		.replace(/ (inspired|style|cuisine)$/i, "")
		.replace(
			/^(none|no|other|any|various|mixed|unknown|home|family|n\/a|n\.a\.|(none |not |un)specified)$/i,
			"",
		)
		.replace(/(^|[ /])\p{Ll}/gu, (start) => start.toLocaleUpperCase())
