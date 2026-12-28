// What the kitchen knows about who eats here, whether it stands on somebody's card or on a line in the notes
// that only names them (no React, no backend).
import { capital, foodOf, saysNothing } from "@/lib/food-lines"
import { seatKey } from "./rules"

export interface Known {
	/** Their card. Left out where only a line in the notes names them: they don't sit down by themselves. */
	key?: string
	name: string
	you?: boolean
	picture?: string
	cantEat: readonly string[]
	rules?: readonly string[]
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

export const once = (texts: readonly string[]) => [...new Set(texts)]
export const isSame = (a: string, b: string) => seatKey(a) === seatKey(b)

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
		known: [...cards, ...others.map((who) => ({ name: who, ...about(who) }))],
		all: kitchen.householdCantEat,
	}
}

/** The lines about everybody, without those that stand under a name at the table. */
export const rulesForAll = (rules: readonly string[], seats: ReadonlyArray<{ name: string }>) =>
	rules.filter((rule) => {
		const name = readLine(rule)?.name
		return !(name && seats.some((seat) => isSame(seat.name, name)))
	})
