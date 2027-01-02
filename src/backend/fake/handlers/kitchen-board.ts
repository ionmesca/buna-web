// The dishes a new kitchen chooses its first dinners from, for the fake `kitchen:board` and
// `kitchenDinners:*`: what the agent brought along first, saying so where somebody can't eat it, then the
// starter dishes, mixed kinds, none with something a person here can't eat. A chosen dish teaches its kind.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext } from "../live-queries"
import { recordChange } from "./change-log"
import { addGroceries } from "./chat-proposals"
import { foodOfRule, hasAny } from "./food-families"
import { assumedIn } from "./kitchen-assumed"
import { clashesIn, linesOf } from "./kitchen-clashes"
import { household, noteText, othersIn, peopleIn, safetyOf } from "./kitchen-people"
import { byTaste, learn } from "./kitchen-tastes"
import { dishesOf, live } from "./plan-writes"

const BOARD = 12
const DINNERS = 3

interface Here {
	/** Left out for everybody. */
	name?: string
	cantEat: string[]
	rules: string[]
}

const everyoneHere = (ctx: FakeContext): Here[] => [
	safetyOf(noteText(ctx, "safety"), household),
	...peopleIn(ctx),
	...othersIn(ctx).map(({ name, text, food }) => ({
		name,
		cantEat: food ? [food] : [],
		rules: food ? [] : [text],
	})),
]

/** Every food somebody here can't eat, the ones in their own words and those only assumed included. */
function cantEatHere(ctx: FakeContext): string[] {
	const said = everyoneHere(ctx).flatMap(({ cantEat, rules }) => [
		...cantEat,
		...rules.map(foodOfRule),
	])
	return [...said, ...assumedIn(ctx).map(({ what }) => what.replace(/^no /, ""))]
}

const fitsThem = (ctx: FakeContext) => {
	const cantEat = cantEatHere(ctx)
	return (row: FakeDoc) => !hasAny(linesOf(row).join(", "), cantEat)
}

/** Who can't eat a dish that was brought along, and what in it. */
export const clashesOf = (ctx: FakeContext, row: FakeDoc) =>
	everyoneHere(ctx).flatMap(({ name, cantEat, rules }) =>
		clashesIn(row, "", [...cantEat, ...rules]).map(({ allergy, ingredient }) => ({
			person: name,
			allergy,
			ingredient,
		})),
	)

const minutes = (row: FakeDoc) => (row.times as { total?: number } | undefined)?.total ?? null

const kindOf = (row: FakeDoc) =>
	String(row.kind ?? row.cuisine ?? (row.tags as string[] | undefined)?.[0] ?? row.title)

/** One dish of each kind before the second of any, so the board shows what there is. */
function mixed(dishes: FakeDoc[]): FakeDoc[] {
	const seen = new Set<string>()
	const first = dishes.filter((dish) => !seen.has(kindOf(dish)) && seen.add(kindOf(dish)))
	return [...first, ...dishes.filter((dish) => !first.includes(dish))]
}

/** What was brought along, then every other dish that fits them. The board shows the first twelve. */
function onOffer(ctx: FakeContext): FakeDoc[] {
	const fits = fitsThem(ctx)
	const recipes = ctx.db.all("recipes").filter((row) => !row.deletedAt && !row.archivedAt)
	const saved = new Set(recipes.map((row) => row.sourceUrl).filter(Boolean))
	const starters = ctx.db
		.all("catalogEntries")
		.filter((row) => row.status === "approved" && !saved.has(row.sourceUrl))
	const cutFirst = [...recipes.filter((row) => !row.broughtBy), ...starters].sort(
		(a, b) => Number(!a.cutoutUrl) - Number(!b.cutoutUrl),
	)
	const brought = recipes.filter((row) => row.broughtBy)
	return [...brought, ...mixed(cutFirst.filter(fits))]
}

const boardRows = (ctx: FakeContext) => onOffer(ctx).slice(0, BOARD)

/** What the dishes on show were chosen by. */
const boardRules = (ctx: FakeContext) => [...new Set(cantEatHere(ctx))].sort().join("\n")

/** Chooses the dishes for what they can't eat now. A backend asks the catalog here, which a read can't. */
export function prepareBoard(ctx: FakeContext) {
	const rules = boardRules(ctx)
	const row = ctx.db.all("kitchenBoards")[0]
	if (row) ctx.db.patch(row._id, { rules })
	else ctx.db.insert("kitchenBoards", { rules })
	return null
}

export function board(ctx: FakeContext) {
	const prepared = ctx.db.all("kitchenBoards")[0]?.rules === boardRules(ctx)
	return {
		/** False until `kitchenDinners:prepareBoard` ran for what they can't eat now. */
		prepared,
		dishes: (prepared ? boardRows(ctx) : []).map((row) => ({
			key: keyOf(row),
			title: row.title,
			minutes: minutes(row),
			cutoutUrl: row.cutoutUrl ?? null,
			imageUrl: row.imageUrl ?? row.thumbnailUrl ?? null,
			kind: kindOf(row),
			plannedBy: row.broughtBy,
			clashes: row.broughtBy
				? clashesOf(ctx, row).map(({ person, allergy }) => ({ person, allergy }))
				: [],
		})),
		/** Every food is looked for by its own words here, so none is left out. */
		unchecked: [],
	}
}

/** A starter dish keeps its key once it is saved, so a page that is open goes on knowing it. */
const keyOf = (row: FakeDoc) => String(row.starterKey ?? row._id)

/** The household's own recipe of this dish; a starter dish is saved as one first. */
function recipeOf(ctx: FakeContext, runId: string, dish: FakeDoc): FakeDoc {
	if (dish._id.startsWith("recipes_")) return dish
	const { _id, _creationTime, status, thumbnailUrl, ...fields } = dish
	const id = ctx.db.insert("recipes", {
		...fields,
		starterKey: _id,
		slug: String(dish.title)
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-"),
		imageUrl: dish.imageUrl ?? thumbnailUrl,
	})
	recordChange(ctx, runId, id, { deletedAt: ctx.now() })
	return ctx.db.get(id) as FakeDoc
}

function nextDay(date: string): string {
	const day = new Date(`${date}T00:00:00Z`)
	day.setUTCDate(day.getUTCDate() + 1)
	return day.toISOString().slice(0, 10)
}

const dinnerDays = (ctx: FakeContext) =>
	new Set(live(ctx).flatMap((slot) => (slot.mealType === "dinner" ? [String(slot.date)] : [])))

/** Each dish as dinner on the first evenings from `from` on that have none, in their order. */
function planDinners(
	ctx: FakeContext,
	runId: string,
	dishes: readonly FakeDoc[],
	from: string,
	status: "accepted" | "proposed",
) {
	const taken = dinnerDays(ctx)
	let date = from
	const planned = dishes.map((dish) => {
		while (taken.has(date)) date = nextDay(date)
		taken.add(date)
		const recipe = recipeOf(ctx, runId, dish)
		const id = ctx.db.insert("mealSlots", {
			date,
			mealType: "dinner",
			status,
			recipeId: recipe._id,
			dishes: [{ dishId: `${runId}_${date}`, recipeId: recipe._id }],
			alternatives: [],
		})
		recordChange(ctx, runId, id, { deletedAt: ctx.now() })
		if (status === "accepted") addGroceries(ctx, recipe, runId)
		return { date, title: String(dish.title), status }
	})
	return { ok: true, runId, planned }
}

const checkDate = (date: string) => {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
		throw fakeDomainError("invalid_request", "fromDate must be a real date written as YYYY-MM-DD.")
}

export function choose(
	ctx: FakeContext,
	runId: string,
	args: { dishKeys: string[]; fromDate: string; oneEvening?: boolean },
) {
	checkDate(args.fromDate)
	// For one evening a dish never moves on to the next: what somebody decided there stays.
	if (args.oneEvening && dinnerDays(ctx).has(args.fromDate)) return { ok: true, runId, planned: [] }
	const all = onOffer(ctx)
	const dishes = [...new Set(args.dishKeys)].flatMap(
		(key) => all.find((dish) => keyOf(dish) === key) ?? [],
	)
	// Also when somebody said they can't eat it while the page was open.
	if (dishes.length === 0 || dishes.length < new Set(args.dishKeys).size)
		throw fakeDomainError("invalid_request", "These dishes have changed. Choose again.")
	for (const dish of dishes)
		learn(ctx, runId, { kind: "like", text: kindOf(dish), cutoutUrl: dish.cutoutUrl })
	// One an agent brought that is on the plan already is only kept there.
	const planned = new Set(
		live(ctx).flatMap((slot) => dishesOf(slot).map((dish) => String(dish.recipeId))),
	)
	const due = dishes.filter((dish) => !(dish.broughtBy && planned.has(dish._id)))
	return planDinners(ctx, runId, due.slice(0, DINNERS), args.fromDate, "accepted")
}

/** Skipped: suggestions by what they said they like, until the week has three dinners. No dish was
 *  chosen, so nothing is learned. `leaveOut` were brought along and turned down. */
export function letAgentChoose(
	ctx: FakeContext,
	runId: string,
	args: { fromDate: string; leaveOut?: string[] },
) {
	checkDate(args.fromDate)
	const fits = fitsThem(ctx)
	const dishes = onOffer(ctx).filter((dish) => fits(dish) && !args.leaveOut?.includes(keyOf(dish)))
	const taken = dinnerDays(ctx)
	const week = [args.fromDate]
	while (week.length < 7) week.push(nextDay(String(week.at(-1))))
	const due = Math.max(0, DINNERS - week.filter((date) => taken.has(date)).length)
	return planDinners(ctx, runId, byTaste(ctx, dishes).slice(0, due), args.fromDate, "proposed")
}
