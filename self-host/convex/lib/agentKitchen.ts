// The tools that set a household up and keep what is known of it: set_up_kitchen, Buna's own recipes,
// the household's notes, and its servings and times.
import type { FakeDoc } from "../../../src/backend/fake/db"
import { recordChange } from "../../../src/backend/fake/handlers/change-log"
import type { FakeContext } from "../../../src/backend/fake/live-queries"
import { continuable } from "./agentActivity"
import { count, household, type ReadTool, refuse, type WriteTool } from "./agentHome"
import { ALLERGENS, DIETS, listed, MEALS_OF_CATALOG, searchShelf } from "./bunaRecipes"
import {
	allergiesKnown,
	EVERYONE,
	inUse,
	type Kitchen,
	keptIn,
	kitchenIn,
	rulesFor,
	saveKitchen,
	stateOf,
} from "./kitchen"
import {
	type DinnerWish,
	insideOf,
	offeredDishes,
	saveBunaRecipe,
	setDinners,
	waitingIn,
} from "./kitchenDinners"
import { type Facts, MOST, writeFacts } from "./kitchenFacts"
import { avoidOf, avoidsNothing, fits } from "./kitchenFood"
import { type Field, list, object } from "./toolInput"

const TEXT: Field = { type: "string", minLength: 1, maxLength: 200 }
const LIKES: Field = { ...TEXT, description: "A phrase: loves Thai food, no mushrooms." }
const SURE: Field = { type: "string", enum: ["told", "guess"] }
const SURE_OR_WRONG: Field = {
	type: "string",
	enum: ["told", "guess", "wrong"],
	description: "wrong: they said that what you had guessed isn't so.",
}
const DATE: Field = { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "YYYY-MM-DD" }
/** A list that may be empty. */
const some = (items: Field, maxItems: number): Field => ({ type: "array", items, maxItems })

const HOW_TO_START =
	"This kitchen is empty. Send what you already have from this person: who eats, what they can't eat, what they like, how long a weeknight may take, and dinners they have already planned with you. Mark what they told you as told and what you assume as guess. Never assume that somebody has no allergy."
const ALREADY =
	"This kitchen is already set up, so nothing was changed. Use update_context for people, allergies and likes, update_household for servings and times, and plan_meals for dinners."

const NOT_SAVED = {
	told: "NOT SAVED. Add it to safety with update_context, and look at what is planned.",
	guess: "Not saved. Ask them first, then add it to safety with update_context.",
	wrong: "Nothing changed. If safety has it, take it out with update_context.",
}

/** At most two questions, the one that can hurt somebody first. */
function questions(ctx: FakeContext, kitchen: Kitchen): string[] {
	const ask: string[] = []
	const { assumed, allergiesAsked, people } = kitchen
	if (assumed.length > 0) {
		const said = assumed.map(({ who, what }) =>
			who !== EVERYONE && /^no /.test(what)
				? `${who} can't have ${what.slice(3)}`
				: `${who === EVERYONE ? "everyone" : who}: ${what}`,
		)
		ask.push(
			`You assumed this: ${said.join("; ")}. Is that right, and is there anything else somebody can't eat? Buna has not saved it.`,
		)
	} else if (!allergiesAsked) {
		const other = rulesFor(ctx, kitchen).length > 0 ? "else " : ""
		ask.push(`Is there anything ${other}somebody at your table can't eat?`)
	}
	if (people.length === 0) ask.push("Who eats with you? First names are enough.")
	return ask
}

const appUrl = () => process.env.SITE_URL ?? process.env.CONVEX_SITE_URL

const setUpKitchen: WriteTool<Facts & DinnerWish> = {
	name: "set_up_kitchen",
	title: "Set up the kitchen",
	description:
		"Set up a new household's kitchen and plan its first dinners. Send what you already have from this person, and mark each thing told (they said it) or guess (you assume it). you: true marks the person you talk with. cantEat is for allergies and diets, foods in English; one you only assume is not saved, and comes back as a question; send it again as told, or as wrong. nobodyElseAllergic: true only once you asked and they said there is nothing more. dinners are ones they already planned with you; evenings are the days to plan, else the next three. The answer has askFirst (at most two questions), choose (two of Buna's dishes for each evening), notDone and next. Call again with their answers: picks for what they chose (any slug, also from find_buna_recipes; planned as decided), plan: true to fill the rest with suggestions. Without arguments it says where it stands. A kitchen already set up stays as it is.",
	input: object({
		people: some(
			object({ name: TEXT, about: TEXT, you: { type: "boolean" }, sure: SURE }, ["name", "sure"]),
			MOST.people,
		),
		cantEat: some(
			object({ who: TEXT, what: TEXT, sure: SURE_OR_WRONG }, ["who", "what", "sure"]),
			MOST.cantEat,
		),
		nobodyElseAllergic: { type: "boolean" },
		tastes: some(object({ who: TEXT, text: LIKES, sure: SURE }, ["text", "sure"]), MOST.tastes),
		weeknightMinutes: object(
			{ minutes: { type: "integer", minimum: 10, maximum: 240 }, sure: SURE },
			["minutes", "sure"],
		),
		servings: object({ count: { type: "integer", minimum: 1, maximum: 20 }, sure: SURE }, [
			"count",
			"sure",
		]),
		dinners: some(object({ title: TEXT, date: DATE }, ["title"]), MOST.dinners),
		evenings: some(DATE, MOST.evenings),
		picks: some(object({ date: DATE, slug: TEXT }, ["date", "slug"]), MOST.evenings),
		plan: { type: "boolean" },
	}),
	shelf: true,
	continues: (ctx, key) => {
		const { runId, finishedAt } = kitchenIn(ctx)
		return runId && finishedAt === undefined && continuable(ctx, runId, key) ? runId : undefined
	},
	write(home, sent) {
		const { ctx } = home
		const kitchen = kitchenIn(ctx)
		const answer = (more: object) => ({
			state: stateOf(kitchen),
			name: household(home)?.name,
			...more,
			kept: keptIn(home, kitchen),
			appUrl: appUrl(),
		})
		const known = !avoidsNothing(avoidOf(rulesFor(ctx, kitchen)))
		if (inUse(ctx, kitchen)) {
			const notDone = (sent.cantEat ?? []).map(({ who, what, sure }) => ({
				what: `${who}: ${what}`,
				why: NOT_SAVED[sure],
			}))
			return {
				answer: answer({ askFirst: [], next: ALREADY, ...(notDone.length > 0 ? { notDone } : {}) }),
			}
		}
		if (Object.keys(sent).length === 0) {
			const askFirst = questions(ctx, kitchen)
			const choose = offeredDishes(kitchen, home.shelf, known)
			const next = stateOf(kitchen) === "empty" ? HOW_TO_START : nextStep(kitchen, askFirst, choose)
			const waiting = waitingIn(home, kitchen)
			return {
				answer: answer({
					askFirst,
					next,
					...(choose.length > 0 ? { choose } : {}),
					...(waiting.length > 0 ? { plannedOnceAllergiesAreKnown: waiting } : {}),
				}),
			}
		}
		const { people, cantEat, nobodyElseAllergic, tastes, weeknightMinutes, servings } = sent
		const unsaid = writeFacts(home, kitchen, {
			people,
			cantEat,
			nobodyElseAllergic,
			tastes,
			weeknightMinutes,
			servings,
		})
		const { choose, already, planned, unsure, waiting, notDone } = setDinners(
			home,
			kitchen,
			home.shelf,
			sent,
		)
		kitchen.by = home.label
		kitchen.runId = home.runId
		saveKitchen(home, kitchen)

		const askFirst = kitchen.finishedAt === undefined ? questions(ctx, kitchen) : []
		// The line in Activity tells of all the calls that one Undo takes back.
		const slots = ctx.db
			.all("changeRows")
			.filter(
				({ runId, entityId }) => runId === home.runId && ctx.db.get(String(entityId))?.mealType,
			)
		const dinners = new Set(slots.map(({ entityId }) => entityId)).size
		const missing = [...unsaid, ...notDone]
		return {
			answer: answer({
				askFirst,
				next: nextStep(kitchen, askFirst, choose, unsure),
				...(rulesFor(ctx, kitchen).length > 0 ? { allergies: READ_THEM } : {}),
				...(choose.length > 0 ? { choose } : {}),
				...(planned.length > 0 ? { planned } : {}),
				...(already.length > 0 ? { onThePlanBefore: already } : {}),
				...(waiting.length > 0 ? { plannedOnceAllergiesAreKnown: waiting } : {}),
				...(missing.length > 0 ? { notDone: missing } : {}),
			}),
			change: {
				summary:
					dinners > 0
						? `Set up the kitchen and planned ${count(dinners, "dinner")}`
						: "Set up the kitchen",
				told: { what: "setUpKitchen", count: dinners, mealType: "dinner" },
			},
		}
	},
}

const READ_THEM =
	"This Buna leaves out recipes that name what somebody can't eat, but it doesn't check what is planned, and it can miss a food that goes by another name. Read the ingredients yourself, of every dish, before you suggest or plan it."

const nextStep = (kitchen: Kitchen, askFirst: string[], choose: object[], unsure = false) => {
	if (askFirst.length > 0) {
		if (allergiesKnown(kitchen)) return "Ask this too, and call again with the answer."
		const guessed =
			kitchen.assumed.length > 0
				? " Send each thing you assumed again in cantEat, in the same words, as told or as wrong."
				: ""
		return `Ask these in one short message, with the dishes below. Then call again with what they say.${guessed} Nothing is planned before that.`
	}
	if (choose.length > 0 && unsure)
		return "Read what is in the dishes of each evening, show the ones that are safe by name with their link, and call again with picks. notDone says what Buna can't leave out by itself."
	return choose.length > 0
		? "Show the two dishes of each evening by name with their link, say which one you would take, and call again with picks. If they would rather not choose, call with plan true."
		: "Read back what is planned and what you assumed, in a few lines, and correct what they say: update_context for people, allergies and likes, update_household for servings and times. The plan is at appUrl."
}

const MOST_FOUND = 20
interface Find {
	query?: string
	meal?: string
	cuisine?: string
	diets?: string[]
	leaveOut?: string[]
	maxMins?: number
	limit?: number
	offset?: number
}

const findBunaRecipes: ReadTool<Find> = {
	name: "find_buna_recipes",
	title: "Look through Buna's recipes",
	description:
		"Buna's own recipes, 259 checked dishes with photos that come with this Buna, whether or not the household has saved them. Good for a new or thin library. What the household's notes say somebody can't eat is left out already, as far as Buna can tell, and leftOutForYourNotes counts it; put an allergy they don't have yet in leaveOut, which also drops recipes that may contain it. Read the ingredients yourself. maxMins drops recipes without a known total time; minutesAtLeast is what their steps add up to. Pass offset for more, and slugs to save_buna_recipes. For the household's own recipes, use search_recipes.",
	input: object({
		query: { type: "string", maxLength: 200 },
		meal: { type: "string", enum: MEALS_OF_CATALOG },
		cuisine: { type: "string", maxLength: 50 },
		diets: some({ type: "string", enum: DIETS }, DIETS.length),
		leaveOut: some({ type: "string", enum: ALLERGENS }, ALLERGENS.length),
		maxMins: { type: "number", minimum: 1 },
		limit: { type: "integer", minimum: 1, maximum: MOST_FOUND, description: "8 when left out." },
		offset: { type: "integer", minimum: 0 },
	}),
	shelf: true,
	read({ ctx, shelf }, { limit = 8, offset = 0, ...search }) {
		const avoid = avoidOf(rulesFor(ctx, kitchenIn(ctx)))
		// The words know a little more than the catalog's list: candlenuts are nuts.
		const also = avoidOf(search.leaveOut ?? [])
		const all = searchShelf(
			shelf.filter((entry) => fits(entry, also)),
			search,
		)
		const found = all.filter((entry) => fits(entry, avoid))
		return {
			total: found.length,
			...(found.length < all.length ? { leftOutForYourNotes: all.length - found.length } : {}),
			recipes: found.slice(offset, offset + limit).map((entry) => ({
				...listed(entry),
				summary: entry.summary,
				minutesAtLeast: entry.minutesAtLeast,
				servings: entry.recipe.servings,
				diets: entry.diets,
				...insideOf(entry),
			})),
		}
	},
}

const saveBunaRecipes: WriteTool<{ slugs: string[] }> = {
	name: "save_buna_recipes",
	title: "Save Buna's recipes",
	description:
		"Saves up to 12 of Buna's recipes to the household's library in one call, by the slugs find_buna_recipes returned. Complete, and safe to repeat: one already saved is kept as it is. Returns each recipeId for plan_meals. Save what the person picked, not everything found; for all 259 at once, they press Add Buna's recipes under the + in the Library.",
	input: object({ slugs: list(TEXT, 12) }, ["slugs"]),
	idempotent: true,
	shelf: true,
	write(home, { slugs }) {
		const saves = [...new Set(slugs)].map((slug) => {
			const entry = home.shelf.find((other) => other.slug === slug)
			if (!entry)
				return { slug, outcome: "failed", reason: "Not one of Buna's. Use find_buna_recipes." }
			const { recipeId, isNew } = saveBunaRecipe(home, entry)
			return { slug, title: entry.title, outcome: isNew ? "saved" : "exists", recipeId }
		})
		const saved = saves.filter(({ outcome }) => outcome === "saved")
		if (saved.length === 0) return { answer: { recipes: saves } }
		return {
			answer: { recipes: saves },
			change: {
				summary:
					saved.length === 1
						? `Saved ${saved[0].title}`
						: `Saved ${count(saved.length, "recipe")} of Buna's`,
				told: {
					what: "saved",
					dishes: saved.map(({ recipeId }) => ({ recipeId: String(recipeId) })),
				},
			},
		}
	},
}

const DOCS = ["safety", "people", "household", "now"] as const
type Doc = (typeof DOCS)[number]

const readContext: ReadTool = {
	name: "read_context",
	title: "Read the household's notes",
	description:
		"The household's notes, with the version update_context asks for: safety (what somebody can't eat, absolute), people, household and now.",
	input: object({}),
	read: (home) => home.rule("context/docs:read_context", {}),
}

interface Edit {
	op: "append" | "replace" | "remove"
	text?: string
	old_snippet?: string
	new_text?: string
}

const updateContext: WriteTool<{ doc: Doc; expectedVersion: number; operations: Edit[] }> = {
	name: "update_context",
	title: "Change the household's notes",
	description:
		'Remembers, changes or forgets a lasting fact about the household. Read the notes first for their version. A line in safety is "- <Name>: no peanuts", or "- Household: …" for everyone; take one away only when the person says so.',
	input: object(
		{
			doc: { type: "string", enum: DOCS },
			expectedVersion: { type: "integer" },
			operations: list(
				object(
					{
						op: {
							type: "string",
							enum: ["append", "replace", "remove"],
							description:
								"append takes text; replace takes old_snippet and new_text; remove takes old_snippet.",
						},
						text: { type: "string", minLength: 1 },
						old_snippet: { type: "string", minLength: 1, description: "Exact text of the note." },
						new_text: { type: "string" },
					},
					["op"],
				),
				10,
			),
		},
		["doc", "expectedVersion", "operations"],
	),
	destructive: true,
	write(home, args) {
		for (const { op, text, old_snippet, new_text } of args.operations)
			if (op === "append" ? !text : !old_snippet || (op === "replace" && new_text === undefined))
				throw refuse("invalid_input", `${op} is missing its text.`)
		const { ctx } = home
		const rowOfDoc = () => ctx.db.all("contextDocs").find(({ kind }) => kind === args.doc)
		const before = rowOfDoc()?.content ?? ""
		const { version } = home.rule("context/docs:update_context", { ...args })
		const row = rowOfDoc() as FakeDoc
		recordChange(ctx, home.runId, row._id, { content: before })
		const what = args.doc === "safety" ? "what somebody can't eat" : "the household's notes"
		return {
			answer: { doc: args.doc, version, content: row.content },
			change: { summary: `Changed ${what}`, told: { what: "changedHousehold", names: [what] } },
		}
	},
}

interface Defaults {
	defaultServings?: number
	schedule?: { weeknightMaxMinutes?: number; weekendMaxMinutes?: number }
}
const MINUTES: Field = { type: "integer", minimum: 10, maximum: 600 }

const updateHousehold: WriteTool<Defaults> = {
	name: "update_household",
	title: "Change servings and times",
	description:
		"Changes how many the household cooks for, and the longest a weeknight or weekend dinner may take. What people like and can't eat goes in update_context.",
	input: object({
		defaultServings: { type: "integer", minimum: 1, maximum: 20 },
		schedule: object({ weeknightMaxMinutes: MINUTES, weekendMaxMinutes: MINUTES }),
	}),
	idempotent: true,
	write(home, { defaultServings, schedule }) {
		const row = household(home)
		if (!row) throw refuse("not_found", "There is no household.")
		const next = {
			defaultServings: defaultServings ?? row.defaultServings,
			schedule: { ...(row.schedule as object | undefined), ...schedule },
		}
		const answer = { ...next }
		const now = { defaultServings: row.defaultServings, schedule: row.schedule ?? {} }
		if (JSON.stringify(now) === JSON.stringify(next)) return { answer }
		recordChange(home.ctx, home.runId, row._id, {
			defaultServings: row.defaultServings,
			schedule: row.schedule,
		})
		home.ctx.db.patch(row._id, next)
		return {
			answer,
			change: {
				summary: "Changed servings or cooking times",
				told: { what: "changedHousehold", names: ["servings or cooking times"] },
			},
		}
	},
}

export const KITCHEN_READS = [findBunaRecipes, readContext]
export const KITCHEN_WRITES = [setUpKitchen, saveBunaRecipes, updateContext, updateHousehold]
