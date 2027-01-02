// What is said about somebody's foods, for the fake `kitchen:*` functions: one line of the safety notes each,
// and `kitchen:updatePerson`, which changes a person in one go. Who is who: ./kitchen-people.ts.
import { asLine, capital, saysNothing } from "../../../lib/food-lines"
import { fakeDomainError } from "../domain-error"
import type { FakeContext } from "../live-queries"
import { recordChange } from "./change-log"
import { type Assumed, settle } from "./kitchen-assumed"
import { noteClashes } from "./kitchen-clashes"
import {
	cardOf,
	household,
	lineIn,
	noteText,
	othersIn,
	peopleIn,
	rename,
	rowOf,
	ruleOf,
	safetyOf,
	same,
	whoseIs,
	writeNote,
} from "./kitchen-people"

/** What is said about a person's foods, one by one: nothing else in the notes changes. */
export interface FoodsSaid {
	addFoods?: readonly string[]
	removeFoods?: readonly string[]
	/** Everything they can't eat, as an agent says it. The app says what is new and what is gone. */
	cantEat?: readonly string[]
}

const isIn = (foods: readonly string[], food: string) => foods.some((each) => same(each, food))

/** Dinners planned already are looked at again. "No known allergies" goes once there is one. */
export function changeFoods(ctx: FakeContext, runId: string, name: string, said: FoodsSaid) {
	const { addFoods = [], removeFoods = [] } = said
	const whose = household(name) ? household : whoseIs(ctx, name)
	const content = noteText(ctx, "safety")
	const before = safetyOf(content, whose).cantEat
	const foods = addFoods.map((food) => food.trim()).filter((food) => food && !saysNothing(food))
	if (foods.some((food) => food.length > 200))
		throw fakeDomainError("invalid_request", "That is too long. Add each food on its own.")
	const kept = content.split("\n").filter((line) => {
		const rule = ruleOf(line)
		if (!rule) return !(foods.length > 0 && whose(lineIn(line)?.name ?? ""))
		return !(rule.food && whose(rule.name) && isIn(removeFoods, rule.food))
	})
	const rules = new Set(
		kept
			.map((line) => ruleOf(line))
			.flatMap((rule) => (rule && whose(rule.name) ? [rule.text.toLowerCase()] : [])),
	)
	const lines = foods.map(asLine)
	const fresh = lines.filter(
		(line) => !rules.has(line.toLowerCase()) && rules.add(line.toLowerCase()),
	)
	const now = [...kept, ...fresh.map((line) => `- ${name}: ${line}`)].filter((line) => line.trim())
	writeNote(ctx, runId, "safety", now.join("\n"))
	settle(ctx, runId, ({ who, what }) => whose(who) && isIn(lines, what))
	noteClashes(ctx, runId, name, before, safetyOf(now.join("\n"), whose).cantEat)
}

/** Everything this person can't eat, in place of the foods before. Their own words stay. */
export function setCantEat(
	ctx: FakeContext,
	runId: string,
	name: string,
	foods: readonly string[],
) {
	const { cantEat } = safetyOf(noteText(ctx, "safety"), whoseIs(ctx, name))
	const removeFoods = cantEat.filter((food) => !isIn(foods, food))
	changeFoods(ctx, runId, name, { addFoods: foods, removeFoods })
}

/** Takes away lines in somebody's own words, named as their card shows them. */
function removeRules(ctx: FakeContext, runId: string, name: string, rules: readonly string[]) {
	const whose = whoseIs(ctx, name)
	const left = noteText(ctx, "safety")
		.split("\n")
		.filter((line) => {
			const rule = ruleOf(line)
			return !(rule && !rule.food && whose(rule.name) && rules.includes(capital(rule.text)))
		})
	writeNote(ctx, runId, "safety", left.join("\n"))
}

interface Said extends FoodsSaid {
	name: string
}

/** What nobody could eat is fine for somebody after all: from now on it stands with each of the others.
 *  Gives back what is said about everyone's foods then. */
export function offTheHousehold<T extends Said>(
	ctx: FakeContext,
	runId: string,
	said: readonly T[],
): Array<T | Said> {
	const off = safetyOf(noteText(ctx, "safety"), household).cantEat.filter((food) =>
		said.some(({ removeFoods = [] }) => isIn(removeFoods, food)),
	)
	if (off.length === 0) return [...said]
	if (othersIn(ctx).length > 0)
		throw fakeDomainError(
			"invalid_request",
			"This is written down for the whole household, and Buna can't tell who else it is about. Change it in the household's notes.",
		)
	changeFoods(ctx, runId, "Household", { removeFoods: off })
	const others = peopleIn(ctx).filter(({ name }) => !said.some((each) => same(each.name, name)))
	return [...said, ...others.map(({ name }): Said => ({ name }))].map((each) => {
		const theirs = off.filter((food) => !isIn(each.removeFoods ?? [], food))
		return { ...each, addFoods: [...(each.addFoods ?? []), ...theirs] }
	})
}

export const wasAsked = (each: FoodsSaid) =>
	Boolean(each.cantEat ?? each.addFoods ?? each.removeFoods)

/** Which guesses are among those that were shown, also once somebody in them goes by a new name. All of
 *  them for whoever doesn't say. */
export function shown(ctx: FakeContext, seen: readonly Assumed[] | undefined) {
	const cards = peopleIn(ctx)
	const known = seen?.map((one) => ({
		...one,
		key: cards.find(({ name }) => same(name, one.who))?.key,
	}))
	return ({ who, what }: Assumed) =>
		!known ||
		known.some((one) => one.what === what && same(cardOf(ctx, one.key)?.name ?? one.who, who))
}

/** What was said about each one's foods. Any of it, also nothing, answers what was assumed of them. */
export function foodsSaid(
	ctx: FakeContext,
	runId: string,
	people: ReadonlyArray<Said>,
	asked: boolean,
	isShown: (guess: Assumed) => boolean,
) {
	for (const { name, cantEat } of people) if (cantEat) setCantEat(ctx, runId, name, cantEat)
	for (const said of offTheHousehold(ctx, runId, people)) changeFoods(ctx, runId, said.name, said)
	const answered = people.filter(wasAsked)
	const all = answered.length === people.length && asked
	const isTheirs = (who: string) => answered.some(({ name }) => whoseIs(ctx, name)(who))
	settle(ctx, runId, (guess) => isShown(guess) && (all || isTheirs(guess.who)))
}

export interface PersonChange {
	key: string
	name?: string
	picture?: string
	cantEat?: string[]
	removeRules?: string[]
	addFoods?: string[]
	removeFoods?: string[]
}

export function changePerson(ctx: FakeContext, runId: string, args: PersonChange) {
	const row = rowOf(ctx, runId, args.key)
	const name = args.name?.trim()
	if (args.name !== undefined && !name)
		throw fakeDomainError("invalid_request", "Give them a name.")
	if (name) rename(ctx, runId, String(row.name), name)
	if (args.picture !== undefined && args.picture !== row.picture) {
		recordChange(ctx, runId, row._id, { picture: row.picture })
		ctx.db.patch(row._id, { picture: args.picture })
	}
	const called = name ?? String(row.name)
	if (args.removeRules) removeRules(ctx, runId, called, args.removeRules)
	if (args.cantEat) setCantEat(ctx, runId, called, args.cantEat)
	for (const each of offTheHousehold(ctx, runId, [{ ...args, name: called }]))
		changeFoods(ctx, runId, each.name, each)
}
