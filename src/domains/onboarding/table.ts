// Who sits at the table, and what each of them can't eat: as the kitchen knows it, and as it was said here
// (no React, no backend). Only what was said is ever saved, so nothing known about somebody gets lost on the
// way, whether it stands on their card, on a line somebody wrote into the notes, or under the name they had.
import { capital, foodOf, saysNothing } from "@/backend/kitchen-lines"
import { calledNow } from "./names"
import { readPeople, sentenceOf } from "./people"
import { type CantEat, EVERYONE, foodsNow, type Said, saying, seatKey, sharedFoods } from "./rules"

export interface Known {
	name: string
	you?: boolean
	picture?: string
	cantEat: readonly string[]
	rules?: readonly string[]
	/** Only a line in the notes names them, so they don't sit down by themselves. */
	noCard?: true
}

export interface Table {
	/** The signed-in person's name. */
	me: string
	known: readonly Known[]
	/** What nobody here can eat. It counts for somebody new, too. */
	all: readonly string[]
}

interface KitchenNow {
	people: readonly Known[]
	householdCantEat: readonly string[]
	householdRules: readonly string[]
}

const once = (texts: readonly string[]) => [...new Set(texts)]
const isSame = (a: string, b: string) => seatKey(a) === seatKey(b)

/** "Leo: no shellfish": a line about somebody without a card, as the kitchen gives it. */
function readLine(line: string) {
	const [, name, text] = /^([^:]+): (.+)$/.exec(line) ?? []
	return name && text ? { name, text: text.replace(/^allergy: /i, "") } : null
}

/** Everybody the kitchen knows something about. `name` is the signed-in person's until it knows them. */
export function tableOf(kitchen: KitchenNow, name: string): Table {
	const lines = kitchen.householdRules.map(readLine).filter((line) => line !== null)
	const about = (who: string) => {
		const texts = lines.filter((line) => isSame(line.name, who)).map((line) => line.text)
		const said = texts.filter((text) => !saysNothing(text))
		return {
			cantEat: said.flatMap((text) => foodOf(text) ?? []),
			rules: said.filter((text) => !foodOf(text)).map(capital),
		}
	}
	const cards = kitchen.people.map((person) => {
		const more = about(person.name)
		return {
			...person,
			cantEat: once([...person.cantEat, ...more.cantEat]),
			rules: once([...(person.rules ?? []), ...more.rules]),
		}
	})
	const others = lines
		.map((line) => line.name)
		.filter(
			(who, index, all) =>
				!cards.some((card) => isSame(card.name, who)) &&
				all.findIndex((each) => isSame(each, who)) === index,
		)
	return {
		me: kitchen.people.find((person) => person.you)?.name ?? name,
		known: [
			...cards,
			...others.map((who) => ({ name: who, noCard: true as const, ...about(who) })),
		],
		all: kitchen.householdCantEat,
	}
}

/** The lines about everybody, without those that stand under a name at the table. */
export const rulesForAll = (rules: readonly string[], seats: ReadonlyArray<{ name: string }>) =>
	rules.filter((rule) => {
		const name = readLine(rule)?.name
		return !(name && seats.some((seat) => isSame(seat.name, name)))
	})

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
	/** The name the kitchen knows somebody by whose name was put right here, by `seatKey`. */
	was: Readonly<Record<string, string>>
	cantEat: CantEat
	typed: Typed | null
}

export interface Seat {
	key: string
	name: string
	you?: true
	/** The name the kitchen knows them by, where it is another one. */
	was?: string
	/** What the kitchen knows they can't eat. */
	knows: string[]
	/** That, with what was said here on top. */
	cantEat: string[]
}

/** The people with a card, without the signed-in person. */
const othersOf = ({ known }: Table) =>
	known.filter((person) => !person.you && !person.noCard).map((person) => person.name)

/** The sentence in the field: what was typed, or the people the kitchen knows. */
export const typedPeople = (answer: Pick<Answer, "people">, table: Table): string =>
	answer.people ?? sentenceOf(othersOf(table))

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
export function seatsOf(answer: Answer, table: Table): Seat[] {
	const { me, known, all } = table
	const { people, knew, was, cantEat } = added(answer)
	const others = othersOf(table)
	const names = known.filter((person) => !person.you).map((person) => person.name)
	const named =
		people === null
			? others
			: readPeople(people, me, names)
					.slice(1)
					.map((person) => person.name)
	const came = others.filter((name) => !named.includes(name) && !knew.includes(name))
	const seat = (name: string, you?: true): Seat => {
		const key = seatKey(name)
		const card = known.find((each) => (you ? each.you : !each.you && isSame(each.name, name)))
		const old = card ? undefined : was[key]
		const before = old ? known.find((each) => isSame(each.name, old)) : undefined
		const about = card ?? before ?? known.find((each) => isSame(each.name, name))
		const knows = once([...all, ...(about?.cantEat ?? [])])
		return {
			key,
			name,
			...(you ? { you } : {}),
			...(before ? { was: before.name } : {}),
			knows,
			cantEat: foodsNow(knows, cantEat[EVERYONE], cantEat[key]),
		}
	}
	return [seat(me, true), ...[...named, ...came].map((name) => seat(name))]
}

/** What the kitchen knows about the one on this seat. */
export const knownAs = ({ known }: Table, seat: Pick<Seat, "name" | "you" | "was">) =>
	known.find((each) => seat.you && each.you) ??
	known.find((each) => isSame(each.name, seat.was ?? seat.name))

/** The answer once the sentence is done. What is known and was said about somebody goes with them to the
 *  name they have now. `before` are the seats when the sentence was opened. */
export function namesSettled(
	answer: Pick<Answer, "was" | "cantEat">,
	table: Table,
	before: readonly Seat[],
	after: readonly Seat[],
): Pick<Answer, "was" | "cantEat"> {
	const isHere = (name: string, seats: ReadonlyArray<{ name: string }>) =>
		seats.some((seat) => isSame(seat.name, name))
	const sat = once([
		...before.filter((seat) => !seat.you).map((seat) => seat.name),
		...othersOf(table),
	])
	/** They sat here by another name already. */
	const isCalledElse = (name: string) =>
		before.some((seat) => seat.was !== undefined && isSame(seat.was, name))
	const gone = sat.filter((name) => !isHere(name, after) && !isCalledElse(name))
	const fresh = after
		.map((seat) => seat.name)
		.filter((name) => !isHere(name, before))
		.filter((name) => !isHere(name, table.known) || isCalledElse(name))
	const was = { ...answer.was }
	const cantEat: Record<string, Said> = { ...answer.cantEat }
	for (const pair of calledNow(gone, fresh)) {
		const [now, then] = [seatKey(pair.now), seatKey(pair.old)]
		const known = was[then] ?? table.known.find((each) => isSame(each.name, pair.old))?.name
		if (known) was[now] = known
		if (cantEat[then]) cantEat[now] = { ...cantEat[then], ...cantEat[now] }
		delete was[then]
		delete cantEat[then]
	}
	return { was, cantEat }
}

/** The foods of one of them, or of everyone, turned into `after`. What is said about everyone goes for
 *  each of them. */
export function withFoods(
	answer: Answer,
	table: Table,
	who: string,
	after: readonly string[],
): CantEat {
	const { cantEat } = answer
	const seats = seatsOf({ ...answer, typed: null }, table)
	if (who !== EVERYONE) {
		const seat = seats.find((each) => each.key === who)
		const under = foodsNow(seat?.knows ?? [], cantEat[EVERYONE])
		return { ...cantEat, [who]: saying(cantEat[who] ?? {}, under, seat?.cantEat ?? [], after) }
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
		else if (seats.some((seat) => seat.knows.includes(food))) now[food] = false
	return { ...cleared, [EVERYONE]: now }
}

/** What Buna's two questions save: who eats here, the signed-in person first, and what was said about their
 *  foods. What the kitchen knows and nobody touched is not said again. */
export const toSetUp = (seats: readonly Seat[]) => ({
	people: seats.map(({ name, was, knows, cantEat }) => ({
		name,
		...(was ? { was } : {}),
		addFoods: cantEat.filter((food) => !knows.includes(food)),
		removeFoods: knows.filter((food) => !cantEat.includes(food)),
	})),
})
