// The allergies a planned dish clashes with, as the backend finds them (its allergyClashes.ts), and the few
// words the Plan and Cook say about them. A dish carries them until it or the allergy changes, or until a
// person says it is fine.

export interface AllergyClash {
	/** Whose allergy; absent when it is the whole household's. */
	person?: string
	/** The allergen in a word or two: "peanut". */
	allergy: string
	/** The recipe's own line. */
	ingredient: string
}

/** "Noah: peanut, sesame · Mia: milk". One ingredient after another can hold the same allergen; it is said
 *  once. */
export function clashWords(clashes: readonly AllergyClash[]): string {
	const people = new Map<string, Set<string>>()
	for (const { person = "Allergy", allergy } of clashes)
		people.set(person, (people.get(person) ?? new Set()).add(allergy))
	return [...people].map(([person, all]) => `${person}: ${[...all].join(", ")}`).join(" · ")
}
