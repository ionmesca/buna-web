// A shopping line and what each source put on it. A line holds one food in units that add up, and
// remembers who asked for how much (a recipe, a planned meal, the person), so a source can be taken
// off again and leave the rest. The demo's own rule keeps the name only.
import type { FakeDoc } from "../../../src/backend/fake/db"
import { recordChange } from "../../../src/backend/fake/handlers/change-log"
import { liveItems } from "../../../src/backend/fake/handlers/shopping-shared"
import type { FakeContext } from "../../../src/backend/fake/live-queries"
import { dedupName, normalizeName } from "../../../src/lib/food-name"

export interface LineSource {
	itemId: string
	amount?: number
	unit?: string
	origin: { kind: "you" } | { kind: "recipe"; recipeId: string; recipeTitle: string }
	/** The planned meal that asked for it (lib/mealGroceries.ts); none when a person did. */
	meal?: string
	/** The add that put it there or last changed it, so one add can name the same food twice. */
	run?: string
}

export interface NewLine {
	listId: string
	name: string
	displayName?: string
	category?: string
	imageUrl?: string
	source: Omit<LineSource, "itemId">
}

/** Units that add up: what one of each is in the measure's smallest. */
const SIZES: Record<string, readonly [measure: string, size: number]> = {
	g: ["mass", 1],
	kg: ["mass", 1000],
	ml: ["volume", 1],
	l: ["volume", 1000],
	tsp: ["spoons", 1],
	tbsp: ["spoons", 3],
}
const measureOf = (unit: string | undefined): readonly [string, number] => {
	const said = normalizeName(unit ?? "")
	return SIZES[said] ?? [dedupName(said), 1]
}

const sourcesOf = (line: FakeDoc): LineSource[] =>
	(line.sources as LineSource[] | undefined) ?? [
		{ itemId: line._id, origin: { kind: "you" }, ...measured(line) },
	]
const measured = (from: Record<string, unknown>) => ({
	...(typeof from.amount === "number" ? { amount: from.amount } : {}),
	...(typeof from.unit === "string" ? { unit: from.unit } : {}),
})

/** What the line says it needs, worked out from its sources: the first one's unit, all of them added. */
function lineFields(sources: LineSource[]) {
	const counted = sources.filter((source) => source.amount !== undefined)
	const unit = counted[0]?.unit
	const total = counted.reduce(
		(sum, source) => sum + (source.amount ?? 0) * measureOf(source.unit)[1],
		0,
	)
	const recipes = new Map(
		sources.flatMap(({ origin }) =>
			origin.kind === "recipe"
				? [[origin.recipeId, { recipeId: origin.recipeId, recipeTitle: origin.recipeTitle }]]
				: [],
		),
	)
	return {
		sources,
		recipeSources: [...recipes.values()],
		amount: counted.length > 0 ? Math.round((total / measureOf(unit)[1]) * 100) / 100 : undefined,
		unit: counted.length > 0 ? unit : sources.find((source) => source.unit)?.unit,
	}
}

/** An open line for the same food whose amount this one can be added to. */
function lineFor(ctx: FakeContext, line: NewLine): FakeDoc | undefined {
	const food = dedupName(line.name)
	const fits = (open: FakeDoc) =>
		line.source.amount === undefined ||
		sourcesOf(open).every(
			(source) =>
				source.amount === undefined || measureOf(source.unit)[0] === measureOf(line.source.unit)[0],
		)
	return liveItems(ctx, line.listId).find(
		(open) => !open.checked && dedupName(String(open.name)) === food && fits(open),
	)
}

const ofRecipe = (source: LineSource, recipeId: string) =>
	source.origin.kind === "recipe" && source.origin.recipeId === recipeId

const write = (ctx: FakeContext, line: FakeDoc, sources: LineSource[]) =>
	ctx.db.patch(line._id, {
		...lineFields(sources),
		updatedAt: Math.max(ctx.now(), Number(line.updatedAt ?? line._creationTime) + 1),
	})

/**
 * Puts a food on the list, on the open line it fits or a new one. A person's own add goes under
 * `runId`, so Undo takes it back; adding from the same recipe again restates its amount instead of
 * doubling it. A meal leaves alone what the person already added from its recipe.
 */
export function addLine(ctx: FakeContext, line: NewLine, runId?: string) {
	const { origin, meal } = line.source
	const open = lineFor(ctx, line)
	if (!open) {
		const itemId = ctx.db.insert("shoppingItems", {
			listId: line.listId,
			name: line.name,
			displayName: line.displayName,
			category: line.category ?? "other",
			imageUrl: line.imageUrl,
			checked: false,
			source: origin.kind === "recipe" ? "recipe" : "manual",
		})
		ctx.db.patch(itemId, lineFields([{ ...line.source, itemId, run: runId }]))
		if (runId) recordChange(ctx, runId, itemId, { archivedAt: ctx.now() })
		return { itemId, merged: false }
	}
	const sources = sourcesOf(open)
	const own =
		origin.kind === "recipe"
			? sources.findIndex(
					(source) =>
						ofRecipe(source, origin.recipeId) &&
						(meal ? source.meal === undefined : source.run !== runId),
				)
			: -1
	if (meal && own >= 0) return { itemId: open._id, merged: true }
	if (runId) {
		const { amount, unit, recipeSources, updatedAt } = open
		recordChange(ctx, runId, open._id, {
			amount,
			unit,
			recipeSources,
			updatedAt,
			sources: open.sources,
		})
	}
	const added = { ...line.source, itemId: open._id, run: runId }
	write(
		ctx,
		open,
		own >= 0
			? sources.map((source, at) => (at === own ? { ...added, meal: source.meal } : source))
			: [...sources, added],
	)
	return { itemId: open._id, merged: true }
}

/**
 * Takes what a meal asked for off the open lines, and a line with nothing else on it off the list.
 * What is already in the basket stays. Answers the foods it took back.
 */
export function takeBack(ctx: FakeContext, listId: string, meal: string): Set<string> {
	const foods = new Set<string>()
	for (const line of liveItems(ctx, listId)) {
		if (line.checked) continue
		const sources = sourcesOf(line)
		const rest = sources.filter((source) => source.meal !== meal)
		if (rest.length === sources.length) continue
		foods.add(dedupName(String(line.name)))
		if (rest.length > 0) write(ctx, line, rest)
		else ctx.db.patch(line._id, { archivedAt: ctx.now(), updatedAt: ctx.now() })
	}
	return foods
}
