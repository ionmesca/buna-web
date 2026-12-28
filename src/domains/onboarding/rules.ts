// Onboarding's pure rules (no React, no backend): who sits at the table, what each of them can't eat as
// the kitchen knows it and as it was said here, what Buna's own two questions save, and today's date.
import { readPeople, sentenceOf } from "./people"

export const EVERYONE = "Everyone"
/** The foods most often off the table; anything else is typed. The words the backend's own allergy
 *  check knows. */
export const FOODS = ["Shellfish", "Nuts", "Milk", "Eggs", "Gluten", "Fish"] as const

/** Foods said here to be off the table (true), or fine after all (false). What was not said stays as the
 *  kitchen knows it, also while an agent goes on filling it in. */
export type Said = Readonly<Record<string, boolean>>
/** What was said about each person, by `seatKey`, and about everyone together. */
export type CantEat = Readonly<Record<string, Said>>

export const seatKey = (name: string) => name.trim().toLowerCase()

/** What is known, with what was said on top; the last one to say something about a food is right. */
export function foodsNow(known: readonly string[], ...said: ReadonlyArray<Said | undefined>) {
	const all: Said = Object.assign({}, ...said)
	const added = Object.keys(all).filter((food) => all[food] && !known.includes(food))
	return [...known.filter((food) => all[food] !== false), ...added]
}

/** `said` after somebody turned the foods in view from `before` into `after`. Nothing is said about a food
 *  that is back to what lies `under` it, so what the kitchen learns later still counts. */
export function saying(
	said: Said,
	under: readonly string[],
	before: readonly string[],
	after: readonly string[],
): Said {
	const now = { ...said }
	for (const food of new Set([...before, ...after])) {
		const off = after.includes(food)
		if (off === before.includes(food)) continue
		if (off === under.includes(food)) delete now[food]
		else now[food] = off
	}
	return now
}

/** The foods none of them can eat. */
export const sharedFoods = (seats: ReadonlyArray<{ cantEat?: readonly string[] }>): string[] =>
	(seats[0]?.cantEat ?? []).filter((food) => seats.every((seat) => seat.cantEat?.includes(food)))

export function toggled(foods: readonly string[], food: string): string[] {
	return foods.includes(food) ? foods.filter((each) => each !== food) : [...foods, food]
}

/** What people put around a food when they are asked what they can't eat: "no kiwi", "peanut allergy". */
const AROUND =
	/^(?:no|allerg(?:ic|y) to|can(?:not|['’]?t) (?:eat|have)) | (?:allergy|intolerance)$/g
/** An answer, and no food: "none", "no allergies". */
const NOTHING = /^(?:no|none|nope|nothing|n\/a|no (?:known )?allerg(?:y|ies))$/

/** "coriander, no kiwi" as two foods, written the way the kitchen writes them, none twice. */
export function typedFoods(text: string): string[] {
	const foods = text
		.split(/[,;]/)
		.map((part) => part.trim().replace(/\s+/g, " ").toLowerCase())
		.filter((part) => part && !NOTHING.test(part))
		.map((part) => part.replace(AROUND, ""))
		.map((food) => food.charAt(0).toUpperCase() + food.slice(1))
	return [...new Set(foods)]
}

/** "sushi, big salads" as two likes, otherwise in their own words, none twice. */
export function typedTastes(text: string): string[] {
	const tastes = text
		.split(/[,;]/)
		.map((part) => part.trim().replace(/\s+/g, " "))
		.filter(Boolean)
		.map((taste) => taste.charAt(0).toUpperCase() + taste.slice(1))
	return [...new Set(tastes)]
}

/** The chips on view: the six, then what somebody typed. */
export function foodsOnView(cantEat: readonly string[]): string[] {
	return [...FOODS, ...cantEat.filter((food) => !(FOODS as readonly string[]).includes(food))]
}

/** The rules a person has to check a recipe for themselves, as they stand on "Your kitchen". One that was
 *  taken away a moment ago is not among them. */
export function toCheck(kitchen: {
	people: ReadonlyArray<{ cantEat: readonly string[]; rules: readonly string[] }>
	householdCantEat: readonly string[]
	householdRules: readonly string[]
	notLookedFor: ReadonlyArray<{ what: string }>
}): string[] {
	const { people, householdCantEat, householdRules, notLookedFor } = kitchen
	const shown = [...people, { cantEat: householdCantEat, rules: householdRules }].flatMap(
		({ cantEat, rules }) => [...cantEat, ...rules],
	)
	// A rule about somebody without a card has their name in front there: "Grandma: no kiwi unless cooked".
	const texts = notLookedFor.flatMap(
		({ what }) => shown.find((text) => text === what || text.endsWith(`: ${what}`)) ?? [],
	)
	return [...new Set(texts)]
}

interface Known {
	name: string
	you?: boolean
	cantEat: readonly string[]
}

/** Foods standing in the field of one seat, or of everyone's, not added yet: they count, and go again as
 *  the word goes on. */
export interface Typed {
	who: string
	foods: readonly string[]
}

/** What was answered so far, on top of what the kitchen knows. */
export interface Answer {
	/** Who eats here, as typed; null while nobody touched it, and it is everyone the kitchen knows. */
	people: string | null
	/** Who the kitchen knew when it was first typed. Somebody an agent added since stays. */
	knew: readonly string[]
	cantEat: CantEat
	typed: Typed | null
}

export interface Seat {
	key: string
	name: string
	you?: true
	cantEat: string[]
}

/** The sentence in the field: what was typed, or the people the kitchen knows. */
export const typedPeople = (answer: Pick<Answer, "people">, known: readonly Known[]): string =>
	answer.people ?? sentenceOf(known.filter((person) => !person.you).map((person) => person.name))

const without = (said: Said | undefined, foods: readonly string[]): Said =>
	Object.fromEntries(Object.entries(said ?? {}).filter(([food]) => !foods.includes(food)))

/** The answer with the typed foods in it for good. */
export function added<T extends Pick<Answer, "cantEat" | "typed">>(answer: T): T {
	const { typed, cantEat } = answer
	if (!typed?.foods.length) return { ...answer, typed: null }
	const now = Object.fromEntries(
		Object.entries(cantEat).map(([key, said]) => [
			key,
			typed.who === EVERYONE
				? without(
						said,
						typed.foods.filter((food) => !said[food]),
					)
				: said,
		]),
	)
	const said = Object.fromEntries(typed.foods.map((food) => [food, true]))
	return {
		...answer,
		typed: null,
		cantEat: { ...now, [typed.who]: { ...now[typed.who], ...said } },
	}
}

/** Everyone at the table now, the signed-in person first, each with all they can't eat. */
export function seatsOf(answer: Answer, known: readonly Known[], me: string): Seat[] {
	const { people, knew, cantEat } = added(answer)
	const others = known.filter((person) => !person.you).map((person) => person.name)
	const named =
		people === null
			? others
			: readPeople(people, me, others)
					.slice(1)
					.map((person) => person.name)
	const came = others.filter((name) => !named.includes(name) && !knew.includes(name))
	const seat = (name: string, person: Known | undefined) => {
		const key = seatKey(name)
		return { key, name, cantEat: foodsNow(person?.cantEat ?? [], cantEat[EVERYONE], cantEat[key]) }
	}
	return [
		{
			...seat(
				me,
				known.find((person) => person.you),
			),
			you: true,
		},
		...[...named, ...came].map((name) =>
			seat(
				name,
				known.find((each) => !each.you && seatKey(each.name) === seatKey(name)),
			),
		),
	]
}

/** The foods of one of them, or of everyone, turned into `after`. What is said about everyone goes for
 *  each of them. */
export function withFoods(
	answer: Answer,
	known: readonly Known[],
	me: string,
	who: string,
	after: readonly string[],
): CantEat {
	const { cantEat } = answer
	const seats = seatsOf({ ...answer, typed: null }, known, me)
	const knownOf = (key: string) =>
		known.find((each) => (each.you ? seatKey(me) : seatKey(each.name)) === key)?.cantEat ?? []
	if (who !== EVERYONE) {
		const before = seats.find((seat) => seat.key === who)?.cantEat ?? []
		const under = foodsNow(knownOf(who), cantEat[EVERYONE])
		return { ...cantEat, [who]: saying(cantEat[who] ?? {}, under, before, after) }
	}
	const before = sharedFoods(seats)
	const changed = [...before, ...after].filter(
		(food) => before.includes(food) !== after.includes(food),
	)
	const cleared = Object.fromEntries(
		Object.entries(cantEat).map(([key, said]) => [key, without(said, changed)]),
	)
	const now: Record<string, boolean> = { ...cleared[EVERYONE] }
	for (const food of changed)
		if (after.includes(food)) now[food] = true
		else if (seats.some((seat) => knownOf(seat.key).includes(food))) now[food] = false
	return { ...cleared, [EVERYONE]: now }
}

/** What Buna's two questions save: the signed-in person first. */
export const toSetUp = (seats: readonly Seat[]) => ({
	people: seats.map(({ name, cantEat }) => ({ name, cantEat })),
})

const pad = (n: number) => String(n).padStart(2, "0")

/** Today in the person's own calendar, YYYY-MM-DD. */
export const localDate = (now: Date) =>
	`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
