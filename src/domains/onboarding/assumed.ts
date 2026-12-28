// An allergy an agent only assumed is nobody's word yet: it becomes a question, asked until somebody has
// answered it. "Can't" goes with the foods that were said; "can" never takes away a food somebody did say.
import { capital, isDiet } from "@/lib/food-lines"
import { EVERYONE, seatKey, sharedFoods } from "./rules"
import type { Seat } from "./table"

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

/** The questions nobody has answered. `answered` holds the keys of those that were, either way: a food that
 *  is tapped off again is not asked about once more. */
export function openQuestions(
	assumed: ReadonlyArray<{ who: string; what: string }>,
	seats: ReadonlyArray<Pick<Seat, "key" | "name" | "you" | "card" | "cantEat">>,
	known: ReadonlyArray<{ name: string }>,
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
		const seat = all
			? undefined
			: seats.find((each) => is(each.card?.name ?? each.name, who) || is(each.name, who))
		// Taken off the table on the page before.
		if (!all && !seat && known.some((each) => is(each.name, who))) return []
		// Nobody here has that name: "can't" counts for all of them.
		const cantEat = seat ? seat.cantEat : sharedFoods(seats)
		const question = {
			...asked(seat?.you ? "you" : all ? "everyone" : who, what),
			seat: seat?.key ?? EVERYONE,
			key: `${seatKey(who)}: ${what}`,
		}
		const said = cantEat.some((food) => about(food) === about(what))
		return said || answered.includes(question.key) ? [] : [question]
	})
}
