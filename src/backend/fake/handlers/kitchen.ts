// Fake `kitchen:*`, shaped like the backend: the household's kitchen as its agent, or its own people, set
// it up (who eats, what they can't eat, what they like, what was only guessed), and the twelve dishes to
// choose the first dinners from (./kitchen-board.ts). A guess is never an allergy.
import type { FakeContext, FakeHandlers } from "../live-queries"
import { sequenced } from "../sequence"
import { recordChange } from "./change-log"
import { board, choose, letAgentChoose } from "./kitchen-board"
import {
	changePerson,
	noteText,
	peopleIn,
	safetyOf,
	settlePictures,
	withCantEat,
	writeNote,
} from "./kitchen-people"
import { receipt } from "./plan-answers"

interface SetUp {
	people: Array<{ name: string; cantEat?: string[] }>
	/** What the agent assumed: shown as a guess, never as a fact. */
	guesses?: string[]
	/** The agent that did it; left out when a person did. */
	by?: { key: string; name: string }
	/** False while the agent hasn't asked about allergies yet. */
	askedCantEat?: boolean
}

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

const habits = (ctx: FakeContext, kind: "like" | "guess") =>
	ctx.db.all("kitchenHabits").filter((row) => row.kind === kind && !row.droppedAt)

function get(ctx: FakeContext) {
	const setup = ctx.db.all("kitchenSetups")[0]
	return {
		state: !setup ? "empty" : setup.askedCantEat ? "ready" : "started",
		by: setup?.by ?? null,
		people: peopleIn(ctx),
		householdCantEat: safetyOf(noteText(ctx, "safety"), "Household").cantEat,
		likes: habits(ctx, "like").map((row) => ({
			key: row._id,
			label: row.text,
			cutoutUrl: row.cutoutUrl,
		})),
		guesses: habits(ctx, "guess").map((row) => ({ key: row._id, text: row.text })),
	}
}

/** The people notes with a section for each name, keeping what is already said about those who stay.
 *  Somebody no longer named leaves. */
function peopleNote(content: string, names: string[]): string {
	const sections = content.split(/^(?=## )/mu).filter((part) => part.trim())
	const sectionOf = (name: string) =>
		sections.find(
			(part) => part.split("\n")[0]?.slice(3).trim().toLowerCase() === name.toLowerCase(),
		)
	const loose = sections.filter((part) => !part.startsWith("## ")).map((part) => part.trim())
	return [...loose, ...names.map((name) => sectionOf(name)?.trim() ?? `## ${name}`)].join("\n\n")
}

/** What the set-up tool and Buna's own first questions write. Safe to repeat: it says who is here now. */
export function setUp(ctx: FakeContext, args: SetUp) {
	const runId = newRun()
	const before = peopleIn(ctx)
	const names = args.people.map((person) => person.name.trim()).filter(Boolean)
	writeNote(ctx, runId, "people", peopleNote(noteText(ctx, "people"), names))
	let safety = noteText(ctx, "safety")
	const gone = before.filter(
		(old) => !names.some((n) => n.toLowerCase() === old.name.toLowerCase()),
	)
	for (const { name } of gone) safety = withCantEat(safety, name, [])
	for (const { name, cantEat } of args.people)
		if (cantEat) safety = withCantEat(safety, name.trim(), cantEat)
	writeNote(ctx, runId, "safety", safety)
	settlePictures(ctx, runId)
	const household = ctx.db.all("households")[0]
	if (household) {
		recordChange(ctx, runId, household._id, { defaultServings: household.defaultServings })
		ctx.db.patch(household._id, { defaultServings: names.length })
	}
	for (const text of args.guesses ?? [])
		if (!ctx.db.all("kitchenHabits").some((row) => row.text === text))
			ctx.db.insert("kitchenHabits", { kind: "guess", text })
	const was = ctx.db.all("kitchenSetups")[0]
	const now = { by: args.by ?? null, askedCantEat: args.askedCantEat ?? true }
	if (was) ctx.db.patch(was._id, now)
	else ctx.db.insert("kitchenSetups", now)
	return { success: true, receipt: receipt(runId) }
}

function setDropped(ctx: FakeContext, key: string, droppedAt: number | undefined) {
	const row = ctx.db.get(key)
	if (!row?._id.startsWith("kitchenHabits_")) return { success: false }
	const runId = newRun()
	recordChange(ctx, runId, key, { droppedAt: row.droppedAt })
	ctx.db.patch(key, { droppedAt })
	return { success: true, receipt: receipt(runId) }
}

export const kitchenHandlers: FakeHandlers = {
	"kitchen:get": get,
	"kitchen:board": board,
	"kitchen:setUp": setUp,
	"kitchen:choose": (
		ctx: FakeContext,
		args: { dishKeys: string[]; fromDate: string; requestId?: string },
	) => once(ctx, args.requestId, (runId) => choose(ctx, runId, args)),
	"kitchen:letAgentChoose": (ctx: FakeContext, args: { fromDate: string; requestId?: string }) =>
		once(ctx, args.requestId, (runId) => letAgentChoose(ctx, runId, args)),
	"kitchen:updatePerson": (
		ctx: FakeContext,
		args: { key: string; name?: string; picture?: string; cantEat?: string[] },
	) => {
		const runId = newRun()
		changePerson(ctx, runId, args)
		return { success: true, receipt: receipt(runId) }
	},
	"kitchen:drop": (ctx: FakeContext, args: { key: string }) => setDropped(ctx, args.key, ctx.now()),
	"kitchen:restore": (ctx: FakeContext, args: { key: string }) =>
		setDropped(ctx, args.key, undefined),
}
