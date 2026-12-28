// Who sits at the table, and what each of them can't eat, as it was said here on top of what the kitchen knows
// (known.ts; no React, no backend). A person is their card in the kitchen, or a key of their own until they
// have one, and never their name: whatever they are called from here on, what is known about them stays with
// them. Only what was said is ever saved, so nothing an agent wrote down in the meantime gets lost.
import { isSame, type Known, once, type Table } from "./known"
import { readPeople } from "./people"
import { type CantEat, EVERYONE, foodsNow, type Said, saying, sharedFoods } from "./rules"

/** The seat of the signed-in person. */
export const YOU = "you"

/** Foods standing in the field of one seat, or of everyone's, not added yet: they count, and go again as
 *  the word goes on. */
export interface Typed {
	who: string
	foods: readonly string[]
}

/** Somebody who sat down here. */
export interface Guest {
	key: string
	name: string
	/** The card an agent wrote for them since, once they are called something else here. */
	card?: string
}

/** What was answered so far, on top of what the kitchen knows. */
export interface Answer {
	/** The sentence in the field. Everyone it names sits down with it. */
	names: string
	guests: readonly Guest[]
	/** What somebody the kitchen knows is called from now on, by their seat. */
	called: Readonly<Record<string, string>>
	/** The cards of those who don't eat here. */
	gone: readonly string[]
	cantEat: CantEat
	typed: Typed | null
}

export const NOTHING_SAID: Answer = {
	names: "",
	guests: [],
	called: {},
	gone: [],
	cantEat: {},
	typed: null,
}

export interface Seat {
	key: string
	name: string
	you?: true
	/** Their card in the kitchen, for whoever has one. */
	card?: Known
	/** What is known about them in somebody's own words. */
	rules: readonly string[]
	/** What the kitchen knows they can't eat. */
	knows: string[]
	/** That, with what was said here on top. */
	cantEat: string[]
}

const without = (said: Said | undefined, food: string, off?: boolean): Said =>
	Object.fromEntries(
		Object.entries(said ?? {}).filter(
			([each, was]) => each !== food || (off !== undefined && was !== off),
		),
	)

/** The answer with the typed foods in it for good. */
export function added<T extends Pick<Answer, "cantEat" | "typed">>(answer: T): T {
	const { typed } = answer
	let cantEat = answer.cantEat
	for (const food of typed?.foods ?? []) {
		const who = String(typed?.who)
		if (who === EVERYONE) cantEat = eachWithout(cantEat, food, false)
		cantEat = { ...cantEat, [who]: { ...cantEat[who], [food]: true } }
	}
	return { ...answer, typed: null, cantEat }
}

/** Nobody says `off` about this food by themselves any more. */
const eachWithout = (cantEat: CantEat, food: string, off: boolean): CantEat =>
	Object.fromEntries(
		Object.entries(cantEat).map(([key, said]) => [
			key,
			key === EVERYONE ? said : without(said, food, off),
		]),
	)

/** Everyone at the table now, the signed-in person first, each with all they can't eat. */
export function seatsOf(answer: Answer, table: Table): Seat[] {
	const { guests, called, gone, cantEat } = added(answer)
	const lines = table.known.filter((each) => !each.key)
	const you = table.known.find((each) => each.you)
	const cards = table.known.filter((each) => each.key && !each.you)
	const nameOf = (card: Known) => called[String(card.key)] ?? card.name
	const cardOf = (guest: Guest) =>
		cards.find((card) => card.key === guest.card) ??
		cards.find((card) => isSame(nameOf(card), guest.name))
	const seated = guests.map((guest) => ({ ...guest, card: cardOf(guest) }))
	const seat = (key: string, name: string, card?: Known): Seat => {
		const about = [card, ...lines.filter((line) => isSame(line.name, name))]
		const knows = once([...table.all, ...about.flatMap((each) => each?.cantEat ?? [])])
		return {
			key,
			name,
			...(key === YOU ? { you: true } : {}),
			...(card ? { card } : {}),
			rules: once(about.flatMap((each) => each?.rules ?? [])),
			knows,
			cantEat: foodsNow(knows, cantEat[EVERYONE], cantEat[key]),
		}
	}
	return [
		seat(YOU, called[YOU] ?? table.me, you),
		...cards
			.filter((card) => !gone.includes(String(card.key)))
			.filter((card) => !seated.some((guest) => guest.card === card))
			.map((card) => seat(String(card.key), nameOf(card), card)),
		...seated.map((guest) => seat(guest.key, guest.name, guest.card)),
	]
}

/** Whoever else here goes by this name. */
export const namedSo = <T extends { key: string; name: string }>(
	seats: readonly T[],
	key: string,
	name: string,
) => seats.find((seat) => seat.key !== key && isSame(seat.name, name))

/** Everyone the sentence names has sat down, and the field is empty again. */
export function sitting<T extends Answer>(answer: T, table: Table): T {
	const seats = seatsOf(answer, table)
	const known = once([...seats, ...table.known].map((each) => each.name))
	const last = Math.max(0, ...answer.guests.map(({ key }) => Number(key.split("-")[1])))
	const fresh = readPeople(answer.names, seats[0]?.name, known)
		.filter(({ you, name }) => !you && !namedSo(seats, "", name))
		.map(({ name }, index) => ({ key: `seat-${last + index + 1}`, name }))
	return { ...answer, names: "", guests: [...answer.guests, ...fresh] }
}

/** Somebody by the name they have from now on, with all that is known and was said about them. */
export function renamed<T extends Answer>(answer: T, table: Table, key: string, name: string): T {
	const card = seatsOf(answer, table).find((seat) => seat.key === key)?.card
	if (!answer.guests.some((guest) => guest.key === key)) {
		const { [key]: _before, ...called } = answer.called
		return { ...answer, called: card?.name === name ? called : { ...called, [key]: name } }
	}
	const guests = answer.guests.map((guest) =>
		guest.key === key ? { ...guest, name, ...(card?.key ? { card: card.key } : {}) } : guest,
	)
	return { ...answer, guests }
}

/** Without somebody who doesn't eat here, and without what was said about them. */
export function removed<T extends Answer>(answer: T, table: Table, key: string): T {
	const card = seatsOf(answer, table).find((seat) => seat.key === key)?.card?.key
	const { [key]: _name, ...called } = answer.called
	const { [key]: _foods, ...cantEat } = answer.cantEat
	return {
		...answer,
		guests: answer.guests.filter((guest) => guest.key !== key),
		gone: card ? once([...answer.gone, card]) : answer.gone,
		called,
		cantEat,
	}
}

/** One food off the table for everyone, or fine again. A second tap undoes the first: each has what they had. */
function forEveryone(answer: Answer, table: Table, food: string, off: boolean): CantEat {
	const isOff = (cantEat: CantEat) =>
		sharedFoods(seatsOf({ ...answer, typed: null, cantEat }, table)).includes(food)
	const back = { ...answer.cantEat, [EVERYONE]: without(answer.cantEat[EVERYONE], food) }
	if (isOff(back) === off) return back
	const each = eachWithout(back, food, !off)
	if (isOff(each) === off) return each
	return { ...each, [EVERYONE]: { ...each[EVERYONE], [food]: off } }
}

/** The foods of one of them, or of everyone, turned into `after`. */
export function withFoods(
	answer: Answer,
	table: Table,
	who: string,
	after: readonly string[],
): CantEat {
	const seats = seatsOf({ ...answer, typed: null }, table)
	if (who !== EVERYONE) {
		const seat = seats.find((each) => each.key === who)
		const { cantEat } = answer
		const under = foodsNow(seat?.knows ?? [], cantEat[EVERYONE])
		return { ...cantEat, [who]: saying(cantEat[who] ?? {}, under, seat?.cantEat ?? [], after) }
	}
	const before = sharedFoods(seats)
	return once([...before, ...after])
		.filter((food) => before.includes(food) !== after.includes(food))
		.reduce(
			(cantEat, food) => forEveryone({ ...answer, cantEat }, table, food, after.includes(food)),
			answer.cantEat,
		)
}

/** What Buna's two questions save: who eats here, the signed-in person first, who doesn't any more, and what
 *  was said about their foods. What the kitchen knows and nobody touched is not said again. */
export function toSetUp(answer: Answer, table: Table) {
	const seats = seatsOf(answer, table)
	const here = seats.map((seat) => seat.card?.key)
	return {
		people: seats.map(({ name, card, knows, cantEat }) => ({
			...(card?.key ? { key: card.key } : {}),
			name,
			addFoods: cantEat.filter((food) => !knows.includes(food)),
			removeFoods: knows.filter((food) => !cantEat.includes(food)),
		})),
		gone: answer.gone.filter((key) => !here.includes(key)),
	}
}

/** What is left to say once it is saved: what nobody can eat goes on for somebody who sits down later. */
export function afterSaving(answer: Answer, table: Table): Answer {
	const { cantEat } = added(answer)
	const shared = sharedFoods(seatsOf(answer, table))
	const foods = Object.entries(cantEat[EVERYONE] ?? {}).filter(
		([food, off]) => off && shared.includes(food),
	)
	return {
		...NOTHING_SAID,
		cantEat: foods.length > 0 ? { [EVERYONE]: Object.fromEntries(foods) } : {},
	}
}
