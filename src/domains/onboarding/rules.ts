// Onboarding's pure rules about foods (no React, no backend): what was said here on top of what the kitchen
// knows, what somebody typed, what a person has to check for themselves; and today's date.
import { capital, saysNothing } from "@/lib/food-lines"

export const EVERYONE = "Everyone"
/** The foods most often off the table; anything else is typed. The words the backend's own allergy
 *  check knows. */
export const FOODS = ["Shellfish", "Nuts", "Milk", "Eggs", "Gluten", "Fish"] as const

/** Foods said here to be off the table (true), or fine after all (false). What was not said stays as the
 *  kitchen knows it, also while an agent goes on filling it in. */
export type Said = Readonly<Record<string, boolean>>
/** What was said about each person, by their seat, and about everyone together. */
export type CantEat = Readonly<Record<string, Said>>

/** A name for comparing: "Leo" and "leo " are one. */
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

/** A food without them. Where more is said than a food, every word counts: "no allergies other than nuts". */
const bare = (part: string) => {
	const food = part.replace(AROUND, "")
	return /allerg|intoleran/.test(food) ? part : food
}

/** "coriander, no kiwi" as two foods, written the way the kitchen writes them, none twice. */
export function typedFoods(text: string): string[] {
	const foods = text
		.split(/[,;]/)
		.map((part) => part.trim().replace(/\s+/g, " ").toLowerCase())
		.filter((part) => part && !saysNothing(part))
		.map((part) => capital(bare(part)))
	return [...new Set(foods)]
}

/** "sushi, big salads" as two likes, otherwise in their own words, none twice. */
export function typedTastes(text: string): string[] {
	const tastes = text
		.split(/[,;]/)
		.map((part) => part.trim().replace(/\s+/g, " "))
		.filter(Boolean)
		.map(capital)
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
	notLookedFor: ReadonlyArray<{ who: string; what: string }>
}): string[] {
	const { people, householdCantEat, householdRules, notLookedFor } = kitchen
	const shown = [...people, { cantEat: householdCantEat, rules: householdRules }].flatMap(
		({ cantEat, rules }) => [...cantEat, ...rules],
	)
	// About somebody without a card the line has their name in front: "Grandma: no offal".
	const texts = notLookedFor.flatMap(({ who, what }) => {
		const lines = [`${who}: ${what}`, `${who}: no ${what}`].map((line) => line.toLowerCase())
		return (
			shown.find((text) => text === what) ??
			shown.find((text) => lines.includes(text.toLowerCase())) ??
			[]
		)
	})
	return [...new Set(texts)]
}

/** Who can't eat a dish, and what in it: "Leo: shellfish · Mia: nuts". The dot stays with the one before. */
export function clashText(clashes: ReadonlyArray<{ person?: string; allergy: string }>): string {
	const people = [...new Set(clashes.map(({ person }) => person))]
	return people
		.map((who) => {
			const theirs = clashes.filter(({ person }) => person === who)
			const foods = new Set(theirs.map(({ allergy }) => allergy.toLowerCase()))
			return `${who ?? "Allergy"}: ${[...foods].join(", ")}`
		})
		.join("\u00a0· ")
}

const pad = (n: number) => String(n).padStart(2, "0")

/** Today in the person's own calendar, YYYY-MM-DD. */
export const localDate = (now: Date) =>
	`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
