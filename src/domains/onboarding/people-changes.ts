// What was said about somebody and is on its way to the kitchen, on top of what the kitchen knows: every
// page shows it at once, the way the kitchen will answer (no React, no backend).
import { asLine, foodOf } from "@/lib/food-lines"
import { listed } from "@/lib/listed"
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

/** More than a food ("Raw onion or coriander"): the kitchen writes it down as a rule in those words. */
const isOwnWords = (food: string) => foodOf(asLine(food)) === undefined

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
						rules: union(
							person.rules.filter((rule) => !removeRules.includes(rule)),
							addFoods.filter(isOwnWords),
						),
						cantEat: union(
							without(person.cantEat),
							addFoods.filter((food) => !isOwnWords(food)),
						),
					}
				: { ...person, cantEat: union(person.cantEat, shared) },
		),
	}
}

/** The kitchen as it is once these have arrived, in their order. */
export const withChanges = (kitchen: Kitchen, changes: readonly Change[]): Kitchen =>
	changes.reduce(applied, kitchen)

/** It says that somebody can't eat something: the one thing that must not get lost. */
export const adds = (now: PersonChange | null) => (now?.addFoods ?? []).length > 0

/** A change that couldn't be saved. */
export interface Unsaved extends Change {
	why: string
	/** They don't eat here any more, as far as the kitchen said last. It holds nobody up, and is kept:
	 *  whoever comes back by Undo comes back with it. */
	isGone?: boolean
}

/** Those left once this is said, too: a food said again, either way, is new. */
export const without = (unsaved: readonly Unsaved[], { key, now }: Change): Unsaved[] =>
	unsaved.flatMap((one) => {
		if (one.key !== key || !now) return [one]
		const { addFoods: on = [], removeFoods = [], removeRules = [] } = now
		const again = [...on, ...removeFoods, ...removeRules]
		const addFoods = one.now?.addFoods?.filter((food) => !again.includes(food))
		return addFoods?.length ? [{ ...one, now: { ...one.now, addFoods } }] : []
	})

/** Each food in them, as somebody's. */
export const unsavedFoods = (unsaved: readonly Unsaved[]) =>
	unsaved.flatMap(({ key, now, isGone }) =>
		isGone ? [] : (now?.addFoods ?? []).map((food) => `${key}: ${food}`),
	)

/** "Couldn't save nuts for Mia and Leo. …": whose, what and why, for whoever is still here. Without a
 *  kitchen nobody has a name, and the foods are said all the same. */
export function unsavedText(kitchen: Pick<Kitchen, "people"> | null, unsaved: readonly Unsaved[]) {
	if (!kitchen) {
		const lost = unsaved.filter(({ isGone }) => !isGone)
		const foods = [...new Set(lost.flatMap(({ now }) => now?.addFoods ?? []))]
		const text = `Couldn't save ${listed(foods).toLowerCase()}. ${lost[0]?.why ?? ""}`.trim()
		return lost.length > 0 ? text : null
	}
	const { people } = kitchen
	const names = new Map<string, string[]>()
	const here = unsaved.flatMap((one) => {
		const name = people.find((person) => isTheirs(person, one.key))?.name
		return name ? [{ ...one, name }] : []
	})
	for (const { name, now } of here) {
		const foods = (now?.addFoods ?? []).join(", ").toLowerCase()
		names.set(foods, [...new Set([...(names.get(foods) ?? []), name])])
	}
	if (names.size === 0) return null
	const all = [...names].map(([foods, who]) => `${foods} for ${listed(who)}`)
	return `Couldn't save ${listed(all)}. ${here[0]?.why ?? ""}`.trim()
}

/** What couldn't be saved, and why the last press led nowhere: neither hides the other. */
export const inFull = (unsaved: string | null, why: string | null) =>
	unsaved && why ? `${unsaved} ${why}` : (unsaved ?? why)
