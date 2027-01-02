// Who sits at the table, and what each of them can't eat, read from what the kitchen knows (no React, no
// backend). Everybody is their card: names only matter where somebody types one.
import { asRule } from "@/lib/food-lines"
import type { Kitchen, KitchenPerson } from "./data"
import { readPeople, shortened } from "./people"
import { type Change, isTheirs, type PersonChange, YOU } from "./people-changes"
import { seatKey, sharedFoods } from "./rules"

const once = (texts: readonly string[]) => [...new Set(texts)]

/** Whoever else here goes by this name. */
export const namedSo = <T extends { key: string; name: string }>(
	people: readonly T[],
	key: string,
	name: string,
) => people.find((person) => person.key !== key && seatKey(person.name) === seatKey(name))

/** "Leo: no shellfish" is about somebody the notes know and who has no card yet. */
const namesInRules = (rules: readonly string[]) =>
	once(rules.flatMap((rule) => /^([^:]+): ./.exec(rule)?.[1] ?? []))

/** As long as a name can be. */
const NAME = 30

/** Each as long as a name can be, and two that are not the same stay two where they can. */
const fitting = (names: readonly string[]) => {
	const short = names.map((name) => shortened(name, NAME))
	return short.map((name, index) =>
		short.indexOf(name) < index ? String(names[index]).slice(0, NAME).trim() : name,
	)
}

/** Those the sentence names who don't sit here yet, in its order. */
export function joining(
	text: string,
	{ people, householdRules }: Pick<Kitchen, "people" | "householdRules">,
): string[] {
	const me = people.find((person) => person.you)?.name
	const sitting = people.map(({ name }) => name)
	const named = readPeople(text, me, sitting, namesInRules(householdRules))
	return once(fitting(named.filter(({ you }) => !you).map(({ name }) => name))).filter(
		(name) => !namedSo(people, "", name),
	)
}

/** The one with this key. The signed-in person is still the one meant once they are written down. */
export const personOf = <T extends Pick<KitchenPerson, "key" | "you">>(
	people: readonly T[],
	key: string | undefined,
) => (key === undefined ? undefined : people.find((person) => isTheirs(person, key)))

/** Everyone, each with all they can't eat: what counts for the whole household counts for each of them. */
export const seatsOf = ({
	people,
	householdCantEat,
}: Pick<Kitchen, "people" | "householdCantEat">): KitchenPerson[] =>
	people.map((person) => ({ ...person, cantEat: once([...householdCantEat, ...person.cantEat]) }))

type Seat = Pick<KitchenPerson, "key" | "name" | "you" | "cantEat" | "rules">

/** Whom a food was given to by a tap for everyone, so that the next tap takes it from nobody else. */
export type Given = Readonly<Record<string, readonly string[]>>

/** Whom a change is about. The signed-in person's key changes once they are written down. */
export const idOf = ({ key, you }: Pick<Seat, "key" | "you">) => (you ? YOU : key)

/** Whoever joined here had no key yet: known by the name they came with. */
const joined = (name: string) => `joined: ${seatKey(name)}`

/** Those who joined by their card instead: a name can be somebody else's after this. */
export function byCard(
	given: Given,
	people: ReadonlyArray<Pick<KitchenPerson, "key" | "name" | "you">>,
): Given {
	const cardOf = (id: string) => {
		const person = people.find(({ name }) => joined(name) === id)
		return person ? [idOf(person)] : []
	}
	return Object.fromEntries(
		Object.entries(given).map(([food, ids]) => [
			food,
			once(ids.flatMap((id) => (id.startsWith("joined: ") ? cardOf(id) : [id]))),
		]),
	)
}

const isGiven = (given: Given, food: string, seat: Pick<KitchenPerson, "key" | "name" | "you">) =>
	[idOf(seat), joined(seat.name)].some((id) => given[food]?.includes(id))

const knows = ({ cantEat, rules }: Pick<Seat, "cantEat" | "rules">, food: string) =>
	[...cantEat, ...rules].some((each) => seatKey(each) === seatKey(food))

/** What each of them has in the same words of their own. */
export const sharedRules = (seats: readonly Seat[]) =>
	(seats[0]?.rules ?? []).filter((rule) => seats.every((seat) => seat.rules.includes(rule)))

/** Whose a rule is that everyone has, when it is tapped for everyone: theirs who were given it here, so that
 *  whoever had it before keeps it; else everybody's. */
export function holdersOf<T extends Seat>(seats: readonly T[], given: Given, rule: string) {
	const to = Object.keys(given).filter((food) => seatKey(food) === seatKey(rule))
	const givenTo = seats.filter((seat) => to.some((food) => isGiven(given, food, seat)))
	return givenTo.length > 0 ? givenTo : seats
}

/** What changes when the foods in view are turned from `before` into `after`. */
export function foodChange(before: readonly string[], after: readonly string[]) {
	const addFoods = after.filter((food) => !before.includes(food))
	const removeFoods = before.filter((food) => !after.includes(food))
	return saying(addFoods, removeFoods)
}

const saying = (addFoods: string[], removeFoods: string[]): PersonChange | null =>
	addFoods.length + removeFoods.length > 0
		? {
				...(addFoods.length > 0 ? { addFoods } : {}),
				...(removeFoods.length > 0 ? { removeFoods } : {}),
			}
		: null

/** The foods everyone shares, turned into `after`: what that says about each of them. A food that was put on
 *  the others here and is tapped off again goes from them alone; otherwise it goes from everybody. */
export function forEveryone(seats: readonly Seat[], given: Given, after: readonly string[]) {
	const { addFoods = [], removeFoods = [] } = foodChange(sharedFoods(seats), after) ?? {}
	// One that reads as somebody's own words stands among their rules.
	const without = (food: string) => seats.filter((seat) => !knows(seat, food))
	const givenTo = (food: string) => seats.filter((seat) => isGiven(given, food, seat))
	const takenFrom = (food: string) => (givenTo(food).length > 0 ? givenTo(food) : seats)
	const changes = seats.flatMap((seat): Change[] => {
		const now = saying(
			addFoods.filter((food) => without(food).includes(seat)),
			removeFoods.filter((food) => takenFrom(food).includes(seat)),
		)
		return now ? [{ key: idOf(seat), now }] : []
	})
	const to = addFoods.flatMap((food) => {
		const ids = without(food).map(idOf)
		return ids.length > 0 ? [[food, ids] as const] : []
	})
	const kept = Object.entries(given).filter(([food]) => !removeFoods.includes(food))
	return { changes, given: Object.fromEntries([...kept, ...to]) as Given }
}

/** Foods that everyone was given here are everyone's, those in their own words, too: whoever joins has them
 *  for as long as they are, and the next tap for everyone takes them back from them as well. */
export function forJoiners(seats: readonly Seat[], given: Given, names: readonly string[]) {
	const addFoods = Object.keys(given).filter(
		(food) =>
			seats.every((seat) => knows(seat, food)) && seats.some((seat) => isGiven(given, food, seat)),
	)
	const to = addFoods.map((food) => [food, [...(given[food] ?? []), ...names.map(joined)]])
	return {
		said: addFoods.length > 0 ? { addFoods } : {},
		given: Object.fromEntries(to) as Given,
	}
}

/** What was said about one of them alone is theirs from then on. */
export function saidApart(given: Given, seat: Seat, { addFoods, removeFoods }: PersonChange) {
	const said = [...(addFoods ?? []), ...(removeFoods ?? [])]
	return Object.fromEntries(
		Object.entries(given).map(([food, ids]) => [
			food,
			said.includes(food) ? ids.filter((id) => id !== idOf(seat) && id !== joined(seat.name)) : ids,
		]),
	) as Given
}

type KeepsTo = Pick<Kitchen, "people" | "householdCantEat" | "householdRules" | "assumedAllergies">

/** Everything a dinner has to keep to, as one text to compare: other words, other dinners. */
export function keepsTo({
	people,
	householdCantEat,
	householdRules,
	assumedAllergies,
}: KeepsTo): string {
	const foods = [...householdCantEat, ...people.flatMap(({ cantEat }) => cantEat)].map(asRule)
	const rules = [...householdRules, ...people.flatMap((person) => person.rules)]
	const assumed = assumedAllergies.map(({ what }) => what)
	return once([...foods, ...rules, ...assumed].map(seatKey))
		.sort()
		.join("\n")
}
