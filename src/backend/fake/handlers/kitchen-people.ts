// Who eats here, for the fake `kitchen:*` functions: a person is a `## Name` section of the people notes;
// what they can't eat is one "- Name: no …" line each in the safety notes, and their picture is a row in
// `kitchenPeople` (key, name, picture, and the account of who signs in with it). A safety line about
// somebody without a section still counts, and stands with the rules of the household.
// A line that names no plain food is somebody's own words: shown as it stands and never rewritten.
import { capital, foodOf, saysNothing } from "../../../lib/food-lines"
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext } from "../live-queries"
import { recordChange } from "./change-log"
import { callerId, membersHere, userName } from "./household"
import { renameAssumed } from "./kitchen-assumed"
import { noteClashes } from "./kitchen-clashes"
import { freeAnimal } from "./member-pictures"

export interface KitchenPerson {
	key: string
	name: string
	you?: true
	picture: string
	cantEat: string[]
	rules: string[]
}

/** The signed-in person's key until they are written down. */
export const YOU = "you"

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
export function lineIn(line: string): { name: string; text: string } | null {
	const found = /^- ([^:]+): (.+)$/u.exec(line.trim())
	return found && { name: String(found[1]).trim(), text: String(found[2]).trim() }
}

/** The same for a line that names something they can't eat. */
export function ruleOf(line: string): { name: string; food?: string; text: string } | null {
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
	const own = [account, first]
	// Called something else here, they leave the account's name to whoever has it.
	const isOwn = own.some((mine) => same(mine, name))
	return {
		userId,
		name,
		is: (said) =>
			same(said, name) || (isOwn && !isOther(said) && own.some((mine) => same(said, mine))),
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
	const members = membersHere(ctx.db)
	const taken = [...rows(ctx), ...members].map((row) => String(row.picture))
	// A member keeps the picture they go by everywhere else.
	const memberOf = (name: string, index: number) =>
		members.find((row) =>
			index === 0 ? row.userId === me.userId : same(String(row.displayName.split(" ")[0]), name),
		)
	return [me.name, ...others].map((name, index) => {
		const row = rows(ctx).find((each) => same(String(each.name), name))
		const own = row ?? memberOf(name, index)
		const picture = own ? String(own.picture) : freeAnimal(taken)
		if (!own) taken.push(picture)
		return {
			key: row ? String(row.key) : index === 0 ? YOU : `new-${name.toLowerCase()}`,
			name,
			...(index === 0 ? { you: true as const } : {}),
			picture,
			...safetyOf(safety, index === 0 ? me.is : (said) => same(said, name)),
		}
	})
}

/** The card with this key. */
export const cardOf = (ctx: FakeContext, key?: string) =>
	peopleIn(ctx).find(({ key: own, you }) => own === key || (key === YOU && you))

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

export function rowOf(ctx: FakeContext, runId: string, key: string): FakeDoc {
	const person = cardOf(ctx, key)
	settlePictures(ctx, runId)
	const row = person && rows(ctx).find((each) => same(String(each.name), person.name))
	if (!row) throw fakeDomainError("not_found", "This person is no longer in the kitchen.")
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
	renameAssumed(ctx, runId, is, name)
	noteClashes(ctx, runId, old, cantEat, [])
	noteClashes(ctx, runId, name, [], cantEat)
}
