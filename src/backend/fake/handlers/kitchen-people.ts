// Who eats here, for the fake `kitchen:*` functions: a person is a `## Name` section of the people notes,
// what they can't eat is one "- Name: no …" line each in the safety notes, and their picture is a row in
// `kitchenPeople` (key, name, picture). Every rule that isn't "no …" is somebody's own words: it is shown
// as it stands and never rewritten.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext } from "../live-queries"
import { recordChange } from "./change-log"
import { callerId, userName } from "./household"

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

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const headings = (content: string) =>
	[...content.matchAll(/^## (.+)$/gmu)].map((found) => String(found[1]).trim())

/** One safety line: whose it is and what it says. "Household" is nobody's in particular. */
function ruleOf(line: string): { name: string; food?: string; text: string } | null {
	const found = /^- ([^:]+): (.+)$/u.exec(line.trim())
	if (!found) return null
	const text = String(found[2]).trim()
	const food = /^no (.+)$/iu.exec(text)?.[1]
	return { name: String(found[1]), text, ...(food ? { food } : {}) }
}

/** The person's own lines: foods they can't eat, and rules in somebody's own words. */
export function safetyOf(content: string, name: string) {
	const mine = content
		.split("\n")
		.map(ruleOf)
		.filter((rule) => rule !== null && same(rule.name, name))
	return {
		cantEat: mine.flatMap((rule) => (rule?.food ? [capital(rule.food)] : [])),
		rules: mine.flatMap((rule) => (rule && !rule.food ? [capital(rule.text)] : [])),
	}
}

/** `content` with this person's "no …" lines replaced by `foods`; every other line stays. */
export function withCantEat(content: string, name: string, foods: readonly string[]): string {
	const kept = content.split("\n").filter((line) => {
		const rule = ruleOf(line)
		return line.trim() !== "" && !(rule?.food && same(rule.name, name))
	})
	const wanted = [...new Set(foods.map((food) => food.trim().toLowerCase()).filter(Boolean))]
	return [...kept, ...wanted.map((food) => `- ${name}: no ${food}`)].join("\n")
}

const rows = (ctx: FakeContext) => ctx.db.all("kitchenPeople")

export function freeAnimal(taken: readonly string[]): string {
	return ANIMALS.find((animal) => !taken.includes(animal)) ?? String(ANIMALS[taken.length % 12])
}

/** The signed-in person first, then everyone the people notes name, in their order. */
export function peopleIn(ctx: FakeContext): KitchenPerson[] {
	const me = userName(ctx.db, callerId(ctx.db))
	const safety = noteText(ctx, "safety")
	const others = headings(noteText(ctx, "people")).filter((name) => !same(name, me))
	const taken = rows(ctx).map((row) => String(row.picture))
	return [me, ...others].map((name, index) => {
		const row = rows(ctx).find((each) => same(String(each.name), name))
		const picture = row ? String(row.picture) : freeAnimal(taken)
		if (!row) taken.push(picture)
		return {
			key: row ? String(row.key) : `new-${name.toLowerCase()}`,
			name,
			...(index === 0 ? { you: true as const } : {}),
			picture,
			...safetyOf(safety, name),
		}
	})
}

/** Gives everyone without one a picture of their own; it stays theirs from now on. */
export function settlePictures(ctx: FakeContext, runId: string) {
	for (const person of peopleIn(ctx)) {
		if (rows(ctx).some((row) => same(String(row.name), person.name))) continue
		const { name, picture } = person
		const id = ctx.db.insert("kitchenPeople", { name, picture })
		ctx.db.patch(id, { key: id })
		recordChange(ctx, runId, id, { name })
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
function rename(ctx: FakeContext, runId: string, row: FakeDoc, name: string) {
	const old = String(row.name)
	if (old === name) return
	if (peopleIn(ctx).some((each) => same(each.name, name) && !same(each.name, old)))
		throw fakeDomainError("name_taken", `There is already a ${name} here.`)
	const lines = (kind: NoteKind, from: string, to: string) =>
		writeNote(
			ctx,
			runId,
			kind,
			noteText(ctx, kind)
				.split("\n")
				.map((line) =>
					line.toLowerCase().startsWith(from.toLowerCase()) ? to + line.slice(from.length) : line,
				)
				.join("\n"),
		)
	lines("people", `## ${old}`, `## ${name}`)
	lines("safety", `- ${old}:`, `- ${name}:`)
	const me = callerId(ctx.db)
	if (me && same(userName(ctx.db, me), old)) {
		recordChange(ctx, runId, me, { name: ctx.db.get(me)?.name })
		ctx.db.patch(me, { name })
	}
	recordChange(ctx, runId, row._id, { name: old })
	ctx.db.patch(row._id, { name })
}

export function changePerson(
	ctx: FakeContext,
	runId: string,
	args: { key: string; name?: string; picture?: string; cantEat?: string[] },
) {
	const row = rowOf(ctx, runId, args.key)
	const name = args.name?.trim()
	if (args.name !== undefined && !name)
		throw fakeDomainError("invalid_request", "Give them a name.")
	if (args.picture !== undefined && args.picture !== row.picture) {
		recordChange(ctx, runId, row._id, { picture: row.picture })
		ctx.db.patch(row._id, { picture: args.picture })
	}
	if (args.cantEat) {
		const content = withCantEat(noteText(ctx, "safety"), String(row.name), args.cantEat)
		writeNote(ctx, runId, "safety", content)
	}
	if (name) rename(ctx, runId, row, name)
}
