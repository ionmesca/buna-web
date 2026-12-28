// Who eats here, for the fake `kitchen:*` functions: a person is a `## Name` section of the people notes;
// what they can't eat is one "- Name: no …" line each in the safety notes, and their picture is a row in
// `kitchenPeople` (key, name, picture, and the account of who signs in with it). A safety line about
// somebody without a section still counts, and stands with the rules of the household.
// A line that names no plain food is somebody's own words: shown as it stands and never rewritten.
import { asRule, capital, foodOf, isDiet, saysNothing } from "../../../lib/food-lines"
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext } from "../live-queries"
import { recordChange } from "./change-log"
import { callerId, userName } from "./household"
import { renameAssumed, settle } from "./kitchen-assumed"
import { noteClashes } from "./kitchen-clashes"

/** In the order they are handed out: the next free one, never by a person's name or looks. */
const ANIMALS = "sheep pig duck rabbit hen cow hedgehog snail squirrel toucan crab turtle".split(
	" ",
)

export interface KitchenPerson {
	key: string
	name: string
	you?: true
	picture: string
	cantEat: string[]
	rules: string[]
}

type NoteKind = "people" | "safety"
/** Whether a name in the notes is this person's. */
export type Whose = (name: string) => boolean

const note = (ctx: FakeContext, kind: NoteKind) =>
	ctx.db.all("contextDocs").find((row) => row.kind === kind)

export const noteText = (ctx: FakeContext, kind: NoteKind) => String(note(ctx, kind)?.content ?? "")

export function writeNote(ctx: FakeContext, runId: string, kind: NoteKind, content: string) {
	const row = note(ctx, kind)
	if (!row) {
		const id = ctx.db.insert("contextDocs", { kind, content, version: 2 })
		recordChange(ctx, runId, id, { content: "" })
		return
	}
	if (row.content === content) return
	recordChange(ctx, runId, row._id, { content: row.content })
	ctx.db.patch(row._id, { content, version: Number(row.version) + 1 })
}

export const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The name a `## Name` line is about; the whole line, so that Sam is not Samantha. */
export const headingOf = (line: string) => /^## (.+)$/u.exec(line)?.[1]?.trim()

/** One safety line: whose it is and what it says, also when that is nothing ("no known allergies"). */
function lineIn(line: string): { name: string; text: string } | null {
	const found = /^- ([^:]+): (.+)$/u.exec(line.trim())
	return found && { name: String(found[1]).trim(), text: String(found[2]).trim() }
}

/** The same for a line that names something they can't eat. */
function ruleOf(line: string): { name: string; food?: string; text: string } | null {
	const said = lineIn(line)
	if (!said || saysNothing(said.text)) return null
	const food = foodOf(said.text)
	return { ...said, ...(food ? { food } : {}) }
}

/** A line about nobody in particular. */
export const household: Whose = (name) =>
	/^(?:household|everyone|everybody|all|family)$/iu.test(name)

/** These lines, read: foods they can't eat, and rules in somebody's own words. */
export function safetyOf(content: string, whose: Whose) {
	const mine = content
		.split("\n")
		.map(ruleOf)
		.filter((rule) => rule !== null)
		.filter((rule) => whose(rule.name))
	return {
		cantEat: mine.flatMap((rule) => (rule.food ? [rule.food] : [])),
		rules: mine.flatMap((rule) => (rule.food ? [] : [capital(rule.text)])),
	}
}

/** `content` without this person's lines; their own words only go when they do (`all`). */
export const withoutLines = (content: string, whose: Whose, all = false): string =>
	content
		.split("\n")
		.filter((line) => {
			const rule = ruleOf(line)
			return line.trim() !== "" && !(rule && whose(rule.name) && (all || rule.food))
		})
		.join("\n")

const rows = (ctx: FakeContext) => ctx.db.all("kitchenPeople")

export function freeAnimal(taken: readonly string[]): string {
	return ANIMALS.find((animal) => !taken.includes(animal)) ?? String(ANIMALS[taken.length % 12])
}

/** The signed-in person: the name on their own row, else the first word of their account's, which stays
 *  theirs to change in Settings. The notes may call them any of these. */
export function meIn(ctx: FakeContext): { userId: string | null; name: string; is: Whose } {
	const userId = callerId(ctx.db)
	const account = userName(ctx.db, userId)
	const first = String(account.split(/\s+/)[0])
	const row =
		rows(ctx).find((each) => each.userId === userId) ??
		rows(ctx).find(
			(each) => !each.userId && [account, first].some((n) => same(n, String(each.name))),
		)
	const name = String(row?.name ?? first)
	const others = rows(ctx).filter((each) => each._id !== row?._id)
	const isOther = (said: string) => others.some((each) => same(String(each.name), said))
	return {
		userId,
		name,
		is: (said) =>
			same(said, name) || (!isOther(said) && [account, first].some((mine) => same(said, mine))),
	}
}

/** Whether a name in the notes means `name`: the signed-in person goes by a few. */
export function whoseIs(ctx: FakeContext, name: string): Whose {
	const me = meIn(ctx)
	return me.is(name) ? me.is : (said) => same(said, name)
}

/** The signed-in person first, then everyone the people notes name, in their order. */
export function peopleIn(ctx: FakeContext): KitchenPerson[] {
	const me = meIn(ctx)
	const safety = noteText(ctx, "safety")
	const named = noteText(ctx, "people")
		.split("\n")
		.map(headingOf)
		.filter((name) => name !== undefined)
	const others = named.filter(
		(name, index) =>
			!me.is(name) && !household(name) && named.findIndex((each) => same(each, name)) === index,
	)
	const taken = rows(ctx).map((row) => String(row.picture))
	return [me.name, ...others].map((name, index) => {
		const row = rows(ctx).find((each) => same(String(each.name), name))
		const picture = row ? String(row.picture) : freeAnimal(taken)
		if (!row) taken.push(picture)
		return {
			key: row ? String(row.key) : `new-${name.toLowerCase()}`,
			name,
			...(index === 0 ? { you: true as const } : {}),
			picture,
			...safetyOf(safety, index === 0 ? me.is : (said) => same(said, name)),
		}
	})
}

/** What the safety notes say about somebody without a card: their allergy counts, too. */
export function othersIn(ctx: FakeContext): Array<{ name: string; text: string; food?: string }> {
	const people = peopleIn(ctx).map((person) => whoseIs(ctx, person.name))
	return noteText(ctx, "safety")
		.split("\n")
		.map(ruleOf)
		.filter((rule) => rule !== null)
		.filter(({ name }) => !household(name) && !people.some((is) => is(name)))
}

/** Gives everyone without one a picture of their own; it stays theirs from now on. */
export function settlePictures(ctx: FakeContext, runId: string) {
	const { userId } = meIn(ctx)
	for (const person of peopleIn(ctx)) {
		const row = rows(ctx).find((each) => same(String(each.name), person.name))
		if (row && (row.userId || !person.you)) continue
		const { name, picture } = person
		const id = row?._id ?? ctx.db.insert("kitchenPeople", { name, picture })
		ctx.db.patch(id, { key: id, ...(person.you && userId ? { userId } : {}) })
		if (!row) recordChange(ctx, runId, id, { name })
	}
}

function rowOf(ctx: FakeContext, runId: string, key: string): FakeDoc {
	const person = peopleIn(ctx).find((each) => each.key === key)
	settlePictures(ctx, runId)
	const row = person && rows(ctx).find((each) => same(String(each.name), person.name))
	if (!row) throw fakeDomainError("not_found", "That person is no longer in this kitchen.")
	return row
}

/** A new name goes into the notes too, so every agent reads the same one. */
export function rename(ctx: FakeContext, runId: string, old: string, name: string) {
	if (old === name) return
	const is = whoseIs(ctx, old)
	if (peopleIn(ctx).some((each) => same(each.name, name) && !is(each.name)))
		throw fakeDomainError("name_conflict", `There is already a ${name} here.`)
	settlePictures(ctx, runId)
	const { cantEat } = safetyOf(noteText(ctx, "safety"), is)
	const lines = (kind: NoteKind, renamed: (line: string) => string) =>
		writeNote(ctx, runId, kind, noteText(ctx, kind).split("\n").map(renamed).join("\n"))
	const theirs = (said: string | undefined) => said !== undefined && is(said)
	lines("people", (line) => (theirs(headingOf(line)) ? `## ${name}` : line))
	lines("safety", (line) =>
		theirs(ruleOf(line)?.name) ? `- ${name}: ${ruleOf(line)?.text}` : line,
	)
	for (const row of rows(ctx).filter((each) => same(String(each.name), old))) {
		recordChange(ctx, runId, row._id, { name: row.name })
		ctx.db.patch(row._id, { name })
	}
	renameAssumed(ctx, is, name)
	noteClashes(ctx, runId, old, cantEat, [])
	noteClashes(ctx, runId, name, [], cantEat)
}

/** What is said about a person's foods, one by one: nothing else in the notes changes. */
export interface FoodsSaid {
	addFoods?: readonly string[]
	removeFoods?: readonly string[]
}

const isIn = (foods: readonly string[], food: string) => foods.some((each) => same(each, food))

/** Dinners planned already are looked at again. "No known allergies" goes once there is one. */
export function changeFoods(ctx: FakeContext, runId: string, name: string, said: FoodsSaid) {
	const { addFoods = [], removeFoods = [] } = said
	const whose = household(name) ? household : whoseIs(ctx, name)
	const content = noteText(ctx, "safety")
	const before = safetyOf(content, whose).cantEat
	const foods = addFoods.map((food) => food.trim()).filter((food) => food && !saysNothing(food))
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
	const lines = foods.map(lineOf)
	const fresh = lines.filter(
		(line) => !rules.has(line.toLowerCase()) && rules.add(line.toLowerCase()),
	)
	const now = [...kept, ...fresh.map((line) => `- ${name}: ${line}`)].filter((line) => line.trim())
	writeNote(ctx, runId, "safety", now.join("\n"))
	settle(ctx, ({ who, what }) => whose(who) && isIn(lines, what))
	noteClashes(ctx, runId, name, before, safetyOf(now.join("\n"), whose).cantEat)
}

/** A food as a line of the notes: "no nuts", "vegetarian", "eggs only baked". */
const lineOf = (food: string) =>
	isDiet(food) || asRule(food) !== food ? asRule(food).toLowerCase() : food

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
	changeFoods(ctx, runId, called, args)
}
