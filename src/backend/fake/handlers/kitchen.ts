// Fake `kitchen:*` and `kitchenDinners:*`, shaped like the backend: the household's kitchen as its agent, or its own people, set
// it up (who eats, what they can't eat, what they like, what was only guessed), and the twelve dishes to
// choose the first dinners from (./kitchen-board.ts). A guess is never an allergy.
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { sequenced } from "../sequence"
import { recordChange } from "./change-log"
import { assume, assumedIn, settle } from "./kitchen-assumed"
import { board, choose, letAgentChoose, prepareBoard } from "./kitchen-board"
import {
	changeFoods,
	changePerson,
	type FoodsSaid,
	headingOf,
	household,
	meIn,
	noteText,
	othersIn,
	type PersonChange,
	peopleIn,
	rename,
	safetyOf,
	same,
	setCantEat,
	settlePictures,
	whoseIs,
	withoutLines,
	writeNote,
} from "./kitchen-people"
import { addTastes, habits } from "./kitchen-tastes"

interface Listed extends FoodsSaid {
	/** Their card: they are the same person, whatever `name` says from now on. */
	key?: string
	name: string
	/** The name the kitchen knows them by, for whoever has no key at hand. */
	was?: string
	/** Everything they can't eat, as an agent says it. The app says what is new and what is gone. */
	cantEat?: readonly string[]
}

interface SetUp {
	/** Everyone who eats here. An agent may say which one is signed in (`you`); they stay either way. */
	people: Array<Listed & { you?: boolean }>
	/** Who doesn't eat here any more, by key. With it everybody else stays, named or not. */
	gone?: string[]
	/** What the agent assumed: shown as a guess, never as a fact. */
	guesses?: string[]
	/** The agent that did it; left out when a person did, which leaves the agent's name on it. */
	by?: { key: string; name: string }
	/** False while the agent hasn't asked about allergies yet. */
	askedCantEat?: boolean
	/** Allergies the agent only assumed: a question, never a fact. */
	assumed?: Array<{ who: string; food: string }>
}

const PEOPLE = 10

let runCounter = 0
const newRun = () => {
	runCounter += 1
	return `kitchen_${sequenced(runCounter)}`
}

/** A retry after a lost answer carries the same `requestId`: it gets the first answer back, and nothing
 *  happens twice. */
function once<T>(ctx: FakeContext, requestId: string | undefined, run: (runId: string) => T): T {
	const before = ctx.db.all("kitchenRequests").find((row) => row.requestId === requestId)
	if (requestId && before) return before.answer as T
	const answer = run(newRun())
	if (requestId) ctx.db.insert("kitchenRequests", { requestId, answer })
	return answer
}

function get(ctx: FakeContext) {
	const setup = ctx.db.all("kitchenSetups")[0]
	const everyone = safetyOf(noteText(ctx, "safety"), household)
	const assumedAllergies = assumedIn(ctx)
	const known = setup?.askedCantEat && assumedAllergies.length === 0
	const people = peopleIn(ctx)
	// Dinners are only looked through for the foods: a rule in somebody's own words is theirs to check.
	const ownWords = [{ name: "Everyone", rules: everyone.rules }, ...people]
	const others = othersIn(ctx)
	return {
		state: !setup ? "empty" : known ? "ready" : "started",
		by: setup?.by ?? null,
		people,
		householdCantEat: everyone.cantEat,
		householdRules: [...everyone.rules, ...others.map(({ name, text }) => `${name}: ${text}`)],
		likes: habits(ctx, "like").map((row) => ({
			key: row._id,
			label: row.text,
			cutoutUrl: row.cutoutUrl,
			imageUrl: row.imageUrl,
		})),
		dislikes: habits(ctx, "dislike").map((row) => ({ key: row._id, label: row.text })),
		guesses: habits(ctx, "guess").map((row) => ({ key: row._id, text: row.text })),
		notLookedFor: [
			...ownWords.flatMap(({ name, rules }) => rules.map((what) => ({ who: name, what }))),
			...others.flatMap(({ name, text, food }) => (food ? [] : [{ who: name, what: text }])),
		],
		assumedAllergies,
	}
}

/** The people notes with a section for each name, keeping what is already said about those who stay.
 *  Somebody no longer named leaves. */
function peopleNote(ctx: FakeContext, names: string[]): string {
	const sections = noteText(ctx, "people")
		.split(/^(?=## )/mu)
		.map((part) => ({ text: part.trim(), of: headingOf(part.split("\n")[0] ?? "") }))
		.filter((part) => part.text)
	const loose = sections.flatMap((part) => (part.of === undefined ? [part.text] : []))
	const sectionOf = (name: string) => {
		const is = whoseIs(ctx, name)
		return sections.find((part) => part.of !== undefined && is(part.of))?.text ?? `## ${name}`
	}
	return [...loose, ...names.map(sectionOf)].join("\n\n")
}

const both = (one?: readonly string[], other?: readonly string[]) =>
	one || other ? [...(one ?? []), ...(other ?? [])] : undefined

/** The card with this key. Until they are written down it is made of their name, or "you". */
const cardOf = (ctx: FakeContext, key?: string) =>
	peopleIn(ctx).find(
		({ key: own, name, you }) =>
			own === key || key === `new-${name.toLowerCase()}` || (key === "you" && you),
	)

/** Those listed, once each, the signed-in person first and by the name they go by. */
function listed(ctx: FakeContext, runId: string, said: SetUp["people"]): Listed[] {
	const people = said.map((each) => ({ ...each, you: each.you ?? cardOf(ctx, each.key)?.you }))
	const own = people.find((person) => person.you)
	const given = own?.name.trim()
	// Said by their key, they are renamed with the others: two may swap names.
	if (given && !own?.key && !meIn(ctx).is(given)) rename(ctx, runId, meIn(ctx).name, given)
	const me = meIn(ctx)
	const myName = (own?.key && given) || me.name
	const all: Listed[] = [{ name: myName }]
	for (const { name: said, you, ...person } of [...people].sort((a) => (a.you ? -1 : 0))) {
		const name = you || (!person.key && me.is(said)) ? myName : said.trim()
		if (!name) continue
		const known = all.find((each) => same(each.name, name))
		if (known?.key && person.key)
			throw fakeDomainError("name_conflict", `There is already a ${name} here.`)
		if (!known) all.push({ name, ...person })
		else
			Object.assign(known, {
				key: known.key ?? person.key,
				cantEat: both(known.cantEat, person.cantEat),
				addFoods: both(known.addFoods, person.addFoods),
				removeFoods: both(known.removeFoods, person.removeFoods),
			})
	}
	return all
}

/** Everybody by the name they have now, also when two of them swap names. */
function renameAll(ctx: FakeContext, runId: string, people: readonly Listed[]) {
	// Nobody by the old name is left when an answer got lost and this is sent again.
	const isHere = (name: string) =>
		[...peopleIn(ctx), ...othersIn(ctx)].some((each) => same(each.name, name))
	const renames = people
		.map(({ key, was, name }) => ({ old: cardOf(ctx, key)?.name ?? was, name }))
		.flatMap(({ old, name }) => (old && old !== name && isHere(old) ? [{ old, name }] : []))
	const isSwap = renames.some(({ name }) => renames.some(({ old }) => same(old, name)))
	if (isSwap) for (const [index, { old }] of renames.entries()) rename(ctx, runId, old, `~${index}`)
	for (const [index, { old, name }] of renames.entries())
		rename(ctx, runId, isSwap ? `~${index}` : old, name)
}

/** Those who left, with everything said about them. */
function leave(ctx: FakeContext, runId: string, gone: ReadonlyArray<{ name: string }>) {
	const isGone = (name: string) => gone.some((each) => same(each.name, name))
	const stay = peopleIn(ctx).filter((each) => !isGone(each.name))
	writeNote(ctx, runId, "people", peopleNote(ctx, namesOf(stay)))
	for (const { name } of gone) {
		setCantEat(ctx, runId, name, [])
		const safety = noteText(ctx, "safety")
		const left = withoutLines(safety, (said) => same(said, name), true)
		writeNote(ctx, runId, "safety", left)
	}
}

const namesOf = (people: ReadonlyArray<{ name: string }>) => people.map(({ name }) => name)

/** Who is here from now on: those listed, and with `gone` everybody else who isn't in it (`stays`). */
function seat(ctx: FakeContext, runId: string, { people: said, gone }: SetUp) {
	const people = listed(ctx, runId, said)
	const leaving = gone?.flatMap((key) => cardOf(ctx, key) ?? []).filter((card) => !card.you)
	if (leaving) leave(ctx, runId, leaving)
	renameAll(ctx, runId, people)
	const others = () =>
		peopleIn(ctx).filter((old) => !people.some((each) => same(each.name, old.name)))
	if (!gone) leave(ctx, runId, others())
	const stays: Listed[] = others().map(({ name }) => ({ name }))
	const all = [...people, ...stays]
	writeNote(ctx, runId, "people", peopleNote(ctx, namesOf(all)))
	settlePictures(ctx, runId)
	return { people: all, stays }
}

/** What nobody could eat is fine for somebody after all: from now on it stands with each of the others. */
function offTheHousehold(ctx: FakeContext, runId: string, people: readonly Listed[]): Listed[] {
	const isIn = (foods: readonly string[] = [], food: string) =>
		foods.some((each) => same(each, food))
	const off = safetyOf(noteText(ctx, "safety"), household).cantEat.filter((food) =>
		people.some(({ removeFoods }) => isIn(removeFoods, food)),
	)
	if (off.length === 0) return [...people]
	if (othersIn(ctx).some(({ name }) => !people.some((each) => same(each.name, name))))
		throw fakeDomainError(
			"invalid_request",
			"This is written down for the whole household, and Buna can't tell who else it is about. Change it in the household's notes.",
		)
	changeFoods(ctx, runId, "Household", { removeFoods: off })
	return people.map((person) => {
		const theirs = off.filter((food) => !isIn(person.removeFoods, food))
		return { ...person, addFoods: both(person.addFoods, theirs) }
	})
}

/** What was said about each one's foods. Any of it, also nothing, answers what was assumed of them. */
function foodsSaid(ctx: FakeContext, runId: string, people: readonly Listed[], asked: boolean) {
	for (const { name, cantEat, ...said } of offTheHousehold(ctx, runId, people)) {
		if (cantEat) setCantEat(ctx, runId, name, cantEat)
		changeFoods(ctx, runId, name, said)
	}
	const answered = people.filter((each) => each.cantEat ?? each.addFoods ?? each.removeFoods)
	const all = answered.length === people.length && asked
	settle(ctx, ({ who }) => all || answered.some(({ name }) => whoseIs(ctx, name)(who)))
}

/** What the set-up tool and Buna's own first questions write. Safe to repeat: it says who is here now. */
export function setUp(ctx: FakeContext, args: SetUp) {
	if (args.people.length === 0 || args.people.length > PEOPLE)
		throw fakeDomainError("invalid_request", `Name 1 to ${PEOPLE} people.`)
	const runId = newRun()
	const { people, stays } = seat(ctx, runId, args)
	const before = ctx.db.all("kitchenSetups")[0]
	// Nobody was asked about somebody who stays without being named.
	const asked = stays.length === 0 || before?.askedCantEat === true
	const now = { by: args.by ?? before?.by ?? null, askedCantEat: args.askedCantEat ?? asked }
	foodsSaid(ctx, runId, people, now.askedCantEat)
	const home = ctx.db.all("households")[0]
	if (home) {
		recordChange(ctx, runId, home._id, { defaultServings: home.defaultServings })
		ctx.db.patch(home._id, { defaultServings: people.length })
	}
	for (const text of args.guesses ?? [])
		if (!ctx.db.all("kitchenHabits").some((row) => row.text === text))
			ctx.db.insert("kitchenHabits", { kind: "guess", text })
	if (before) ctx.db.patch(before._id, now)
	else ctx.db.insert("kitchenSetups", now)
	assume(ctx, args.assumed ?? [])
	return { ok: true, runId }
}

function setDropped(ctx: FakeContext, key: string, droppedAt: number | undefined) {
	const row = ctx.db.get(key)
	if (!row?._id.startsWith("kitchenHabits_"))
		throw fakeDomainError("not_found", "This is no longer in the kitchen.")
	const runId = newRun()
	recordChange(ctx, runId, key, { droppedAt: row.droppedAt })
	ctx.db.patch(key, { droppedAt })
	return { ok: true, runId }
}

export const kitchenHandlers: FakeHandlers = {
	"kitchen:get": get,
	"kitchen:board": board,
	"kitchen:setUp": setUp,
	"kitchenDinners:prepareBoard": prepareBoard,
	"kitchenDinners:choose": (
		ctx: FakeContext,
		args: { dishKeys: string[]; fromDate: string; requestId?: string },
	) => once(ctx, args.requestId, (runId) => choose(ctx, runId, args)),
	"kitchenDinners:letAgentChoose": (
		ctx: FakeContext,
		args: { fromDate: string; leaveOut?: string[]; requestId?: string },
	) => once(ctx, args.requestId, (runId) => letAgentChoose(ctx, runId, args)),
	"kitchen:updatePerson": (ctx: FakeContext, args: PersonChange) => {
		const runId = newRun()
		changePerson(ctx, runId, args)
		return { ok: true, runId }
	},
	"kitchen:addTastes": (
		ctx: FakeContext,
		args: { likes?: string[]; dislikes?: string[]; requestId?: string },
	) =>
		once(ctx, args.requestId, (runId) => {
			addTastes(ctx, runId, args)
			return { ok: true, runId }
		}),
	"kitchen:drop": (ctx: FakeContext, args: { key: string }) => setDropped(ctx, args.key, ctx.now()),
	"kitchen:restore": (ctx: FakeContext, args: { key: string }) =>
		setDropped(ctx, args.key, undefined),
}
