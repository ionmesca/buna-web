// A household's kitchen as an agent sets it up: who eats, what they can't, what they like, and which
// of it nobody has said yet. The household's notes hold it in plain lines, where every agent reads
// them; one `kitchen` row keeps what a line can't: pictures, guesses, and the dinners still open.
import type { FakeDoc } from "../../../src/backend/fake/db"
import { recordChange } from "../../../src/backend/fake/handlers/change-log"
import { DOC_CAPS } from "../../../src/backend/fake/handlers/context-docs"
import { live } from "../../../src/backend/fake/handlers/plan-writes"
import type { FakeContext } from "../../../src/backend/fake/live-queries"
import { type AgentHome, household } from "./agentHome"
import { plainFood } from "./kitchenFood"

export const EVERYONE = "Household"
export type Sure = "told" | "guess"

export interface Person {
	key: string
	name: string
	picture: string
	/** Nobody has said yet that this person eats here. */
	guess?: boolean
	/** Their account here, for the one the agent talks with. */
	userId?: string
}

/** A line of the people note, and whether somebody said it. */
interface Fact {
	key: string
	kind: "about" | "taste"
	/** The person's key; none for everyone. */
	who?: string
	text: string
	guess: boolean
	line: string
}

export interface Brought {
	date: string
	title: string
	recipeId?: string
	slug?: string
	planned?: boolean
}

export type Setting = "weeknight" | "servings"

export interface Kitchen {
	people: Person[]
	facts: Fact[]
	/** Settings an agent assumed, as it set them. */
	guessed: Partial<Record<Setting, number>>
	/** Allergies an agent only assumed: asked about, never written down. */
	assumed: Array<{ who: string; what: string }>
	/** Somebody has said that nobody else has an allergy. */
	allergiesAsked: boolean
	brought: Brought[]
	/** The dishes shown for each evening that isn't decided. */
	offered: Array<{ date: string; slugs: string[] }>
	/** How many dinners the set-up has planned. */
	planned: number
	/** The key's name. */
	by?: string
	/** What the set-up's changes are kept under, so one Undo takes them all. */
	runId?: string
	finishedAt?: number
}

/** Made anew each time: a call changes its kitchen in place. */
const emptyKitchen = (): Kitchen => ({
	people: [],
	facts: [],
	guessed: {},
	assumed: [],
	allergiesAsked: false,
	brought: [],
	offered: [],
	planned: 0,
	by: undefined,
	runId: undefined,
	finishedAt: undefined,
})

export type Note = "people" | "safety"

const TABLE = "kitchen"
const rowIn = (ctx: FakeContext): FakeDoc | undefined => ctx.db.all(TABLE)[0]

export const kitchenIn = (ctx: FakeContext): Kitchen => {
	const { _id, _creationTime, ...stored } = rowIn(ctx) ?? { _id: "", _creationTime: 0 }
	return { ...emptyKitchen(), ...(structuredClone(stored) as Partial<Kitchen>) }
}

const noteRow = (ctx: FakeContext, kind: string) =>
	ctx.db.all("contextDocs").find((row) => row.kind === kind)
export const linesOf = (ctx: FakeContext, kind: Note): string[] =>
	String(noteRow(ctx, kind)?.content ?? "")
		.split("\n")
		.filter((line) => line.trim())

/** Writes a note under the call's run. False, and nothing written, when it has no room. */
export function writeLines({ ctx, runId }: AgentHome, kind: Note, lines: string[]): boolean {
	const content = lines.join("\n")
	if (content.length > DOC_CAPS[kind]) return false
	const id =
		noteRow(ctx, kind)?._id ?? ctx.db.insert("contextDocs", { kind, content: "", version: 1 })
	const row = ctx.db.get(id) as FakeDoc
	if (row.content === content) return true
	recordChange(ctx, runId, id, { content: row.content })
	ctx.db.patch(id, { content, version: Number(row.version) + 1 })
	return true
}

/** Adds a line. One that is there already isn't written twice. */
export function addLine(home: AgentHome, kind: Note, line: string): boolean {
	const lines = linesOf(home.ctx, kind)
	return lines.some((other) => same(other, line)) || writeLines(home, kind, [...lines, line])
}

export function saveKitchen({ ctx, runId }: AgentHome, kitchen: Kitchen): void {
	const id = rowIn(ctx)?._id ?? ctx.db.insert(TABLE, { ...emptyKitchen() })
	const row = ctx.db.get(id) as FakeDoc
	const before = Object.keys(emptyKitchen()).map((key) => [key, row[key]])
	recordChange(ctx, runId, id, Object.fromEntries(before))
	ctx.db.patch(id, { ...kitchen })
	// The app reads what was only assumed in a row of its own, so that no dish it offers has it either.
	const { assumed } = kitchen
	const shared = ctx.db.all("kitchenSetups")[0]
	if (!shared && assumed.length === 0) return
	const sharedId = shared?._id ?? ctx.db.insert("kitchenSetups", { assumed: [] })
	recordChange(ctx, runId, sharedId, { assumed: shared?.assumed ?? [] })
	ctx.db.patch(sharedId, { assumed })
}

export function readSetting(home: AgentHome, name: Setting): number | undefined {
	const row = household(home)
	const value =
		name === "servings"
			? row?.defaultServings
			: (row?.schedule as Record<string, unknown> | undefined)?.weeknightMaxMinutes
	return typeof value === "number" ? value : undefined
}

export function writeSetting(home: AgentHome, name: Setting, value: number): void {
	const row = household(home)
	if (!row || readSetting(home, name) === value) return
	const { defaultServings, schedule } = row
	recordChange(
		home.ctx,
		home.runId,
		row._id,
		name === "servings" ? { defaultServings } : { schedule },
	)
	home.ctx.db.patch(
		row._id,
		name === "servings"
			? { defaultServings: value }
			: { schedule: { ...(schedule as object | undefined), weeknightMaxMinutes: value } },
	)
}

export const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** The safety note's rules. A line written in another way is a rule for everyone. */
export const safetyRules = (ctx: FakeContext): Array<{ who: string; rule: string }> =>
	linesOf(ctx, "safety").map((line) => {
		const [, who, rule] = /^\s*-\s*([^:]+):\s*(.+)$/.exec(line) ?? []
		return who && rule ? { who: who.trim(), rule } : { who: EVERYONE, rule: line }
	})

/** Everything the dishes must do without, and for whom; what was only assumed counts until somebody
 *  answers. */
export const avoidedBy = (ctx: FakeContext, { assumed }: Kitchen) => [
	...safetyRules(ctx),
	...assumed.map(({ who, what }) => ({ who, rule: what })),
]
export const rulesFor = (ctx: FakeContext, kitchen: Kitchen): string[] => [
	...new Set(avoidedBy(ctx, kitchen).map(({ rule }) => rule)),
]

export const allergiesKnown = ({ allergiesAsked, assumed }: Kitchen) =>
	allergiesAsked && assumed.length === 0

const isStarted = ({ people, runId }: Kitchen) => people.length > 0 || runId !== undefined

/** Notes or a kitchen that is done: an agent leaves them as they are. */
export const inUse = (ctx: FakeContext, kitchen: Kitchen): boolean =>
	kitchen.finishedAt !== undefined ||
	(!isStarted(kitchen) && ctx.db.all("contextDocs").some((row) => String(row.content).trim()))

/** The days whose dinner is decided: a skipped one is open. */
export const dinnerDays = (ctx: FakeContext) =>
	new Set(
		live(ctx).flatMap(({ mealType, status, date }) =>
			mealType === "dinner" && status !== "skipped" ? [String(date)] : [],
		),
	)

/** A household that has never planned anything, or whose set-up isn't done. */
export function isNew(ctx: FakeContext): boolean {
	const kitchen = kitchenIn(ctx)
	if (inUse(ctx, kitchen)) return false
	if (!isStarted(kitchen)) return live(ctx).length === 0
	if (stateOf(kitchen) !== "ready") return true
	// The last dinners may come from plan_meals, which doesn't tell the kitchen.
	const dinners = dinnerDays(ctx)
	const now = new Date(ctx.now()).toISOString().slice(0, 10)
	return dinners.size === 0 || kitchen.offered.some(({ date }) => date >= now && !dinners.has(date))
}

const DISLIKES =
	/\b(no|not|never|without|less|hates?|dislikes?|avoids?|can(no|['’])?t|do(es)?n['’]?t)\b/i
export const isDislike = (text: string) => DISLIKES.test(text)

const split = (rules: string[]) => ({
	cantEat: rules.flatMap((rule) => plainFood(rule) ?? []),
	rules: rules.filter((rule) => !plainFood(rule)),
})

/** The kitchen as an answer tells it. */
export function keptIn(home: AgentHome, kitchen: Kitchen) {
	const { ctx } = home
	const written = new Set(linesOf(ctx, "people"))
	// Somebody taken out of the notes is no longer here.
	const people = kitchen.people.filter(({ name }) =>
		[...written].some((line) => line.toLowerCase().startsWith(`- ${name.toLowerCase()}`)),
	)
	const facts = kitchen.facts.filter(({ line }) => written.has(line))
	const nameOf = (key: string) => kitchen.people.find((person) => person.key === key)?.name
	const said = ({ who, text }: Fact) => (who ? `${nameOf(who)}: ${text}` : text)
	const told = facts.filter(({ kind, guess }) => kind === "taste" && !guess)
	const safety = safetyRules(ctx)
	const rulesOf = (name: string) =>
		safety.filter(({ who }) => same(who, name)).map(({ rule }) => rule)
	const known = (who: string) =>
		who === EVERYONE || kitchen.people.some(({ name }) => same(name, who))
	const others = safety.filter(({ who }) => !known(who)).map(({ who, rule }) => `${who}: ${rule}`)
	const everyone = split(rulesOf(EVERYONE))
	const assumed = (["weeknight", "servings"] as const).filter(
		(name) =>
			kitchen.guessed[name] !== undefined && kitchen.guessed[name] === readSetting(home, name),
	)
	const { by } = kitchen
	return {
		...(by ? { by: { key: by.toLowerCase().split(/[^a-z0-9]+/)[0] || "agent", name: by } } : {}),
		people: people.map(({ key, name, picture, userId }) => ({
			key,
			name,
			...(userId && userId === userOf(home) ? { you: true } : {}),
			picture,
			...split(rulesOf(name)),
		})),
		householdCantEat: everyone.cantEat,
		householdRules: [...everyone.rules, ...others],
		likes: told
			.filter(({ text }) => !isDislike(text))
			.map((fact) => ({ key: fact.key, label: said(fact) })),
		dislikes: told
			.filter(({ text }) => isDislike(text))
			.map((fact) => ({ key: fact.key, label: said(fact) })),
		guesses: [
			...people.filter(({ guess }) => guess).map(({ key, name }) => ({ key, text: name })),
			...facts.filter(({ guess }) => guess).map((fact) => ({ key: fact.key, text: said(fact) })),
			...assumed.map((name) => ({ key: `setting_${name}`, text: settingText(home, name) })),
		],
	}
}

const settingText = (home: AgentHome, name: Setting) => {
	const value = readSetting(home, name)
	return name === "servings" ? `Dinner for ${value}` : `Up to ${value} minutes on weekdays`
}

/** The account of the person whose key this is. */
export const userOf = ({ ctx }: AgentHome) => String(ctx.db.get("fakeSession_virtual")?.userId)

export const stateOf = (kitchen: Kitchen) =>
	kitchen.people.length > 0 && allergiesKnown(kitchen)
		? "ready"
		: isStarted(kitchen)
			? "started"
			: "empty"
