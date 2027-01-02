// A kitchen's first dinners: which of Buna's dishes suit it, two for each evening, and putting the
// chosen ones on the plan. Nothing is planned before somebody has said who can't eat what.
import type { FakeDoc } from "../../../src/backend/fake/db"
import { live } from "../../../src/backend/fake/handlers/plan-writes"
import { type AgentHome, addDays, household, isDate, today } from "./agentHome"
import { type BunaRecipe, dishKey, listed, mixed, relevance, wordsOf } from "./bunaRecipes"
import { slugOfPhoto } from "./catalogAbout"
import { addStarter } from "./extra"
import {
	allergiesKnown,
	avoidedBy,
	type Brought,
	dinnerDays,
	EVERYONE,
	isDislike,
	type Kitchen,
	readSetting,
	rulesFor,
} from "./kitchen"
import { MOST, type NotDone } from "./kitchenFacts"
import { avoidOf, avoidsNothing, fits, names, unsureRules } from "./kitchenFood"

const FIRST_DINNERS = 3
const DAYS_AHEAD = 60
/** When nobody has said how long a weeknight may take. */
const WEEKNIGHT_MINUTES = 45
const WEEKEND_MINUTES = 90

export interface DinnerWish {
	dinners?: Array<{ title: string; date?: string }>
	evenings?: string[]
	picks?: Array<{ date: string; slug: string }>
	/** Fill the open evenings with the first dish of each. */
	plan?: boolean
}

interface Planned {
	date: string
	title: string
	status: "accepted" | "suggested"
	recipeId?: string
	entry?: BunaRecipe
}

/** Starts the list somewhere else for each household, so that not all begin alike. */
function turned<T>(list: T[], seed: string): T[] {
	let at = 0
	for (const char of seed) at = (at * 31 + char.charCodeAt(0)) % Math.max(1, list.length)
	return [...list.slice(at), ...list.slice(0, at)]
}

/** Buna's dinners this household can eat, the ones closest to what it likes first. */
function ranked(home: AgentHome, kitchen: Kitchen, safe: BunaRecipe[]): BunaRecipe[] {
	const tastes = kitchen.facts.filter(({ kind }) => kind === "taste").map(({ text }) => text)
	const liked = wordsOf(tastes.filter((text) => !isDislike(text)).join(" "))
	const disliked = avoidOf(tastes.filter(isDislike))
	// The list buys what a recipe says, so one for two leaves a table of four short.
	const eaters = readSetting(home, "servings") ?? 0
	const feeds = ({ recipe }: BunaRecipe) => (recipe.servings ?? 0) >= eaters
	return turned(mixed(safe.filter(({ meal }) => meal === "dinner")), String(household(home)?._id))
		.filter((entry) => fits(entry, { ...disliked, diets: [] }))
		.map((entry) => ({ entry, score: relevance(entry, liked) }))
		.sort((a, b) => b.score - a.score || Number(feeds(b.entry)) - Number(feeds(a.entry)))
		.map(({ entry }) => entry)
}

const isWeekend = (date: string) => [0, 6].includes(new Date(date).getUTCDay())

/** How long cooking may take that evening. */
function longestOn(home: AgentHome, date: string): number {
	const weeknight = readSetting(home, "weeknight") ?? WEEKNIGHT_MINUTES
	const { weekendMaxMinutes } = (household(home)?.schedule ?? {}) as { weekendMaxMinutes?: number }
	return isWeekend(date) ? (weekendMaxMinutes ?? Math.max(WEEKEND_MINUTES, weeknight)) : weeknight
}

/** Two dishes for each evening, from two cuisines where it can, and none twice. */
function dishesFor(
	home: AgentHome,
	from: BunaRecipe[],
	evenings: string[],
	taken: Set<string>,
): Map<string, BunaRecipe[]> {
	const cuisines = new Set<string>()
	const take = (longest: number) => {
		const quick = from.filter(
			({ slug, minutes }) => !taken.has(slug) && minutes !== undefined && minutes <= longest,
		)
		const found = quick.find(({ cuisine }) => !cuisines.has(cuisine)) ?? quick[0]
		if (!found) return []
		taken.add(found.slug)
		cuisines.add(found.cuisine)
		return [found]
	}
	return new Map(
		evenings.map((date) => {
			const longest = longestOn(home, date)
			const dishes = [...take(longest), ...take(longest)]
			// With much to avoid, a longer dish is better than none; its minutes are in the answer.
			return [date, dishes.length > 0 ? dishes : take(Number.POSITIVE_INFINITY)]
		}),
	)
}

/** Brings along the dinners they had planned already, offers dishes, and plans what was decided. */
export function setDinners(
	home: AgentHome,
	kitchen: Kitchen,
	shelf: BunaRecipe[],
	{ dinners = [], evenings: asked = [], picks = [], plan = false }: DinnerWish,
) {
	const notDone: NotDone[] = []
	const { ctx } = home
	const now = today(home)
	const last = addDays(now, DAYS_AHEAD - 1)
	const wrongDay = (date: string) =>
		isDate(date) && date >= now && date <= last
			? undefined
			: `${date} is not one of the next ${DAYS_AHEAD} days.`
	const rules = rulesFor(ctx, kitchen)
	const avoid = avoidOf(rules)
	const unsure = unsureRules(rules)
	for (const rule of unsure) notDone.push({ what: rule, why: UNSURE })
	const safe = shelf.filter((entry) => fits(entry, avoid))

	const decided = new Set([...dinnerDays(ctx)].filter((date) => date >= now))
	/** Who can't eat a dinner, and what; a copy of Buna's by what the catalog knows of it. */
	const clash = (title: string, own?: FakeDoc | null, slug?: string): string | undefined => {
		const from = slug ?? slugOfPhoto(own?.imageUrl)
		const entry = shelf.find((other) => other.slug === from)
		const isIn = (rule: string) => {
			const avoid = avoidOf([rule])
			return (
				(entry && !fits(entry, avoid)) ||
				(!(entry && !own) && names(own ? textOf(own) : title, avoid))
			)
		}
		const broken = avoidedBy(ctx, kitchen).filter(({ rule }) => isIn(rule))
		if (broken.length === 0) return undefined
		const said = broken.map(({ who, rule }) => (who === EVERYONE ? rule : `${who}: ${rule}`))
		return `It has, or may have, something somebody here can't eat (${said.join("; ")}).`
	}
	const already = live(ctx)
		.filter((slot) => slot.mealType === "dinner" && decided.has(String(slot.date)))
		.map((slot) => {
			const own = slot.recipeId ? ctx.db.get(String(slot.recipeId)) : null
			const title = String(own?.title ?? slot.title ?? "Something planned")
			const warning = slot.status === "cooked" ? undefined : clash(title, own)
			return { date: String(slot.date), title, ...(warning ? { warning } : {}) }
		})
	const closed = () => new Set([...decided, ...kitchen.brought.map(({ date }) => date)])
	const openEvenings = (count: number) => {
		const taken = closed()
		const open: string[] = []
		// From six in the evening, the first dinner to plan is tomorrow's.
		for (let date = today(home, 6); open.length < count && date <= last; date = addDays(date, 1))
			if (!taken.has(date)) open.push(date)
		return open
	}

	// The ones with a day first, so that one without doesn't take it.
	const inOrder = [...dinners.filter(({ date }) => date), ...dinners.filter(({ date }) => !date)]
	for (const { title: said, date } of inOrder) {
		const title = said.trim()
		const known = kitchen.brought.find(
			(other) =>
				dishKey(other.title) === dishKey(title) &&
				(!date || date === other.date || (!other.planned && !wrongDay(date))),
		)
		const own = ownRecipe(home, title)
		if (known) {
			known.recipeId ??= own?._id
			if (date && date !== known.date && !closed().has(date)) known.date = date
			continue
		}
		const why =
			(date && wrongDay(date)) ||
			(date && closed().has(date) && `Dinner on ${date} is decided already.`) ||
			(kitchen.brought.length >= MOST.dinners &&
				`${MOST.dinners} dinners at a time. Use plan_meals for more.`)
		if (why) {
			notDone.push({ what: title, why })
			continue
		}
		const entry = own ? undefined : shelf.find((other) => dishKey(other.title) === dishKey(title))
		const brought: Brought = { title, date: date ?? openEvenings(1)[0] }
		if (own) brought.recipeId = own._id
		if (entry) brought.slug = entry.slug
		kitchen.brought.push(brought)
	}

	for (const { date, slug } of picks) {
		const entry = shelf.find((other) => other.slug === slug)
		// What they pick now takes the place of what still waits for that evening.
		const others = kitchen.brought.filter((other) => other.date !== date || other.planned)
		const isTaken = decided.has(date) || others.some((other) => other.date === date)
		const why = !entry
			? "Not one of Buna's recipes. Take a slug from choose or find_buna_recipes."
			: (wrongDay(date) ?? (isTaken ? `Dinner on ${date} is decided already.` : ""))
		if (why || !entry) notDone.push({ what: entry?.title ?? slug, why })
		else kitchen.brought = [...others, { date, title: entry.title, slug }]
	}

	// One that waited while its evening was filled some other way.
	kitchen.brought = kitchen.brought.filter(({ date, title, planned }) => {
		if (planned || !decided.has(date)) return true
		notDone.push({ what: title, why: `Dinner on ${date} is decided already.` })
		return false
	})

	// What an allergy rules out now, also one that was said after the dinner was.
	kitchen.brought = kitchen.brought.filter(({ title, slug, recipeId, planned }) => {
		const why = !planned && clash(title, recipeId ? ctx.db.get(recipeId) : null, slug)
		if (!why) return true
		notDone.push({
			what: title,
			why: `Not planned. ${why} If they are sure it is fine, use plan_meals.`,
		})
		return false
	})

	// The evenings and dishes of last time, but for a dish that an answer has ruled out.
	const before = new Map(
		kitchen.offered.filter(({ date }) => date >= now).map(({ date, slugs }) => [date, slugs]),
	)
	for (const date of asked) {
		const why = wrongDay(date) ?? (closed().has(date) && `Dinner on ${date} is decided already.`)
		if (why) notDone.push({ what: date, why })
	}
	const wanted = asked.filter((date) => !wrongDay(date))
	const waitingNow = kitchen.brought.filter(({ planned }) => !planned).length
	const first = () => openEvenings(Math.max(0, FIRST_DINNERS - kitchen.planned - waitingNow))
	const evenings = [
		...new Set(wanted.length > 0 ? wanted : before.size > 0 ? before.keys() : first()),
	]
		.filter((date) => date >= now && !closed().has(date))
		.sort()
		.slice(0, MOST.evenings)
	const kept = new Map(
		evenings.flatMap((date) => {
			const dishes = (before.get(date) ?? []).flatMap(
				(slug) =>
					safe.find(
						(entry) => entry.slug === slug && (entry.minutes ?? 0) <= longestOn(home, date),
					) ?? [],
			)
			return dishes.length > 1 ? [[date, dishes] as const] : []
		}),
	)
	const taken = new Set([
		...[...kept.values()].flat().map(({ slug }) => slug),
		...kitchen.brought.flatMap(({ slug }) => slug ?? []),
	])
	const fresh = dishesFor(
		home,
		ranked(home, kitchen, safe),
		evenings.filter((date) => !kept.has(date)),
		taken,
	)
	const offered = evenings.flatMap((date) => {
		const dishes = kept.get(date) ?? fresh.get(date) ?? []
		if (dishes.length === 0)
			notDone.push({
				what: date,
				why: "None of Buna's dinners fits. Find one yourself, add it with create_recipe and plan it.",
			})
		return dishes.length > 0 ? [{ date, dishes }] : []
	})

	const waiting: Planned[] = kitchen.brought
		.filter(({ date, planned }) => !planned && date >= now && !decided.has(date))
		.map(({ date, title, recipeId, slug }) => ({
			date,
			title,
			status: "accepted",
			recipeId,
			entry: safe.find((entry) => entry.slug === slug),
		}))
	const known = allergiesKnown(kitchen)
	const planned: Planned[] = known
		? [
				...waiting,
				...(plan && unsure.length === 0 ? offered : []).map(({ date, dishes: [entry] }) => ({
					date,
					title: entry.title,
					status: "suggested" as const,
					entry,
				})),
			]
		: []
	for (const dinner of planned) {
		planDinner(home, dinner)
		if (dinner.entry) continue
		if (!dinner.recipeId) notDone.push({ what: dinner.title, why: NAME_ONLY })
		else if (rules.length > 0) notDone.push({ what: dinner.title, why: OWN_RECIPE })
	}
	const done = new Set(planned.map(({ date }) => date))
	kitchen.brought = kitchen.brought.map((dinner) =>
		done.has(dinner.date) ? { ...dinner, planned: true } : dinner,
	)
	const open = offered.filter(({ date }) => !done.has(date))
	kitchen.offered = open.map(({ date, dishes }) => ({
		date,
		slugs: dishes.map(({ slug }) => slug),
	}))
	kitchen.planned += planned.length
	if (known && kitchen.people.length > 0 && open.length === 0 && decided.size + planned.length > 0)
		kitchen.finishedAt = ctx.now()

	return {
		choose: offeredDishes(kitchen, shelf, !avoidsNothing(avoid)),
		already,
		planned: planned
			.map(({ date, title, status, entry }) => {
				const serves = entry?.recipe.servings
				const eaters = readSetting(home, "servings")
				const short = serves && eaters && serves < eaters
				return {
					date,
					title,
					status,
					...(short
						? {
								warning: `The recipe and its groceries are for ${serves}, and they cook for ${eaters}.`,
							}
						: {}),
				}
			})
			.sort((a, b) => (a.date < b.date ? -1 : 1)),
		unsure: unsure.length > 0,
		waiting: waitingIn(home, kitchen),
		notDone,
	}
}

const UNSURE =
	"Buna leaves out only the dishes that name this, and one may have it by another name. Read every dish yourself and send picks; plan doesn't choose for you here."
const OWN_RECIPE =
	"Planned from the household's own recipe, whose allergens nobody has listed. Read its ingredients with get_recipe."
const NAME_ONLY =
	"Planned by name only: its groceries aren't on the list, and nobody has read what is in it. To add its recipe, use create_recipe, then plan_meals on that day with replace."

/** The dinners that go on the plan by themselves once somebody has said who can't eat what. */
export function waitingIn(home: AgentHome, kitchen: Kitchen) {
	if (allergiesKnown(kitchen)) return []
	const decided = dinnerDays(home.ctx)
	return kitchen.brought
		.filter(({ planned, date }) => !planned && date >= today(home) && !decided.has(date))
		.map(({ date, title }) => ({ date, title }))
}

/** The dishes shown for each open evening. With `careful`, what is in them, for the agent to read
 *  against what somebody can't eat. */
export const offeredDishes = ({ offered }: Kitchen, shelf: BunaRecipe[], careful: boolean) =>
	offered.map(({ date, slugs }) => ({
		date,
		dishes: slugs
			.flatMap((slug) => shelf.find((entry) => entry.slug === slug) ?? [])
			.map((entry) => ({
				...listed(entry),
				servings: entry.recipe.servings,
				...(careful ? insideOf(entry) : {}),
			})),
	}))

/** What is in a dish. */
export const insideOf = (entry: BunaRecipe) => ({
	allergens: { contains: entry.contains, mayContain: entry.mayContain },
	ingredients: ingredientsOf(entry),
})

const textOf = ({ title, ingredients }: FakeDoc) => `${title} ${JSON.stringify(ingredients ?? [])}`

const ingredientsOf = ({ recipe }: BunaRecipe): string[] =>
	recipe.ingredients.map((row) =>
		typeof row === "string" ? row : (row.name ?? ("raw" in row ? row.raw : row.line)),
	)

/** The household's own recipe for a dish, by the same words in any order. */
const ownRecipe = ({ ctx }: AgentHome, title: string): FakeDoc | undefined =>
	ctx.db
		.all("recipes")
		.find((row) => row.deletedAt === undefined && dishKey(String(row.title)) === dishKey(title))

function planDinner(home: AgentHome, { date, title, status, recipeId, entry }: Planned): void {
	const id = recipeId ?? (entry && saveBunaRecipe(home, entry).recipeId)
	home.rule("mealSlots:replaceSlot", {
		slot: {
			date,
			mealType: "dinner",
			...(id ? { recipeId: id } : { title }),
			status: status === "accepted" ? "accepted" : "proposed",
		},
		changeRunId: home.runId,
	})
}

/** Copies one of Buna's recipes into the library, or answers the copy that is there. */
export function saveBunaRecipe({ ctx, runId }: AgentHome, { slug, recipe }: BunaRecipe) {
	const { id, receipt } = addStarter(ctx, [recipe], { slug, changeRunId: runId })
	return { recipeId: String(id), isNew: receipt !== undefined }
}
