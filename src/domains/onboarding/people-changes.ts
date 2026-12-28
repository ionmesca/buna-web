// What was said about somebody and is on its way to the kitchen, on top of what the kitchen knows: every
// page shows it at once, the way the kitchen will answer (no React, no backend).
import type { Kitchen, KitchenPerson } from "./data"
import { seatKey } from "./rules"

/** The signed-in person's key until they are written down. It means them afterwards, too. */
export const YOU = "you"

export interface PersonChange {
	name?: string
	picture?: string
	addFoods?: string[]
	removeFoods?: string[]
	/** Rules in somebody's own words that no longer hold. */
	removeRules?: string[]
}

export interface Change {
	/** Their card. */
	key: string
	/** Null: they don't eat here. */
	now: PersonChange | null
}

export const isTheirs = (person: Pick<KitchenPerson, "key" | "you">, key: string) =>
	person.key === key || (key === YOU && person.you === true)

const union = (foods: readonly string[], more: readonly string[]) => [
	...new Set([...foods, ...more]),
]

function applied(kitchen: Kitchen, { key, now }: Change): Kitchen {
	const { people, householdCantEat, assumedAllergies } = kitchen
	const old = people.find((person) => isTheirs(person, key))
	if (!old) return kitchen
	const isAbout = ({ who }: { who: string }) => seatKey(who) === seatKey(old.name)
	if (!now)
		return {
			...kitchen,
			people: people.filter((person) => person !== old),
			assumedAllergies: assumedAllergies.filter((each) => !isAbout(each)),
		}
	const { addFoods = [], removeFoods = [], removeRules = [], ...said } = now
	const name = said.name ?? old.name
	const without = (foods: readonly string[]) => foods.filter((food) => !removeFoods.includes(food))
	// Fine for one of them after all: from now on it stands with each of the others.
	const shared = householdCantEat.filter((food) => removeFoods.includes(food))
	return {
		...kitchen,
		householdCantEat: without(householdCantEat),
		assumedAllergies: assumedAllergies.map((each) =>
			isAbout(each) ? { ...each, who: name } : each,
		),
		people: people.map((person) =>
			person === old
				? {
						...person,
						...said,
						rules: person.rules.filter((rule) => !removeRules.includes(rule)),
						cantEat: union(without(person.cantEat), addFoods),
					}
				: { ...person, cantEat: union(person.cantEat, shared) },
		),
	}
}

/** The kitchen as it is once these have arrived, in their order. */
export const withChanges = (kitchen: Kitchen, changes: readonly Change[]): Kitchen =>
	changes.reduce(applied, kitchen)
