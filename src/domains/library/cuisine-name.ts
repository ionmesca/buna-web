// A recipe's cuisine is free text, so "italian" and "Italian" are one cuisine, with one name. In a file of its own
// because every recipe read needs it; the dishes (cuisines.ts) load with the Library's filter. Pure.

/** The one name of a cuisine, however a recipe writes it: "middle-eastern" is Middle Eastern. */
export const cuisineName = (written: string): string =>
	written
		.replace(/[\s-]+/g, " ")
		.trim()
		.replace(/(^|[ /])\p{Ll}/gu, (start) => start.toLocaleUpperCase())
