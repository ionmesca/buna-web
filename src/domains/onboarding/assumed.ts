// An allergy an agent only assumed is nobody's word yet: it becomes a question, asked until somebody has
// answered it. "Can't" goes with the foods that were said; "can" never takes away a food somebody did say.
import { capital, isDiet } from "@/lib/food-lines"
import type { KitchenPerson } from "./data"
import { EVERYONE, seatKey } from "./rules"

export interface Question {
	key: string
	/** Whose foods "can't" goes to. */
	seat: string
	food: string
	ask: string
	/** Which answer means that they can't. */
	cant: "yes" | "no"
}

const isNo = (what: string) => /^no /i.test(what)

/** What is left of "no peanut" and of "severe peanut allergy": the same food. "Eggs only baked" stays itself. */
const about = (what: string) =>
	what
		.toLowerCase()
		.replace(/^allergy: |^no /, "")
		.split(/\s+/)
		.filter(
			(word) => !/^(severe|strong|mild|allergy|allergic|to|intolerance|intolerant)$/.test(word),
		)
		.map((word) => word.replace(/s$/, ""))
		.join(" ")

function asked(who: string, what: string): Pick<Question, "ask" | "cant" | "food"> {
	const food = /^no (.+)$/i.exec(what)?.[1]
	if (food) return { ask: `Can ${who} eat ${food}?`, cant: "no", food: capital(food) }
	const rule = what.replace(/^allergy: /i, "")
	if (!isDiet(rule)) return { ask: `${capital(who)}: ${rule}?`, cant: "yes", food: capital(rule) }
	return {
		ask: `${who === "you" ? "Are" : "Is"} ${who} ${rule}?`,
		cant: "yes",
		food: capital(rule),
	}
}

/** An answer the way the kitchen takes it: up to 200 letters each, none left out. An agent may have written
 *  more, and not every list has spaces. */
export const inParts = (text: string): string[] =>
	(text.match(/\S.{0,198}(?=\s|$)|\S{0,198}[,;/]|\S{1,199}/gsu) ?? []).map((part) =>
		part.replace(/[,;/]$/, ""),
	)

/** The questions nobody has answered. `answered` holds the keys of those that were, either way: a food that
 *  is tapped off again is not asked about once more. */
export function openQuestions(
	assumed: ReadonlyArray<{ who: string; what: string }>,
	seats: ReadonlyArray<Pick<KitchenPerson, "key" | "name" | "you" | "cantEat" | "rules">>,
	answered: readonly string[],
): Question[] {
	const is = (name: string, who: string) => seatKey(name) === seatKey(who)
	return assumed.flatMap(({ who, what }, index) => {
		// One assumption can come in two wordings: asked once, as "Can Leo eat peanut?" where it can be.
		const twice = assumed.some(
			(other, place) =>
				is(other.who, who) &&
				about(other.what) === about(what) &&
				(isNo(other.what) === isNo(what) ? place < index : isNo(other.what)),
		)
		if (twice) return []
		const all = is(who, "Household") || is(who, EVERYONE)
		const seat = all ? undefined : seats.find((each) => is(each.name, who))
		const question = {
			...asked(seat?.you ? "you" : all ? "everyone" : who, what),
			seat: seat?.key ?? EVERYONE,
			key: `${seatKey(who)}: ${what}`,
		}
		// Nobody here has that name: "can't" counts for all of them.
		const said = (seat ? [seat] : seats).every((each) =>
			[...each.cantEat, ...each.rules].some((food) => about(food) === about(what)),
		)
		return said || answered.includes(question.key) ? [] : [question]
	})
}
