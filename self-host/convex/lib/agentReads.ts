// The tools that only read. Their answers are short on purpose: an agent pays for every word.
import type { FakeDoc } from "../../../src/backend/fake/db"
import { dishesOf, live } from "../../../src/backend/fake/handlers/plan-writes"
import { liveItems, openList } from "../../../src/backend/fake/handlers/shopping-shared"
import { agentLines, canUndo, isUndone, liveRunOf, runOf } from "./agentActivity"
import {
	type AgentHome,
	addDays,
	checkDate,
	household,
	type ReadTool,
	rowOf,
	today,
	weekday,
} from "./agentHome"
import { recipeSummary, wholeRecipe } from "./agentRecipes"
import { isNew } from "./kitchen"
import { object } from "./toolInput"

const SET_UP_FIRST =
	"This household is new. Start with set_up_kitchen: send what you already have from this person, assume the rest and mark it as a guess, and ask only what the answer puts in askFirst. Never assume that somebody has no allergy."

/** Clears what isn't there, so an answer says only what it knows. */
const said = <T extends object>(fields: T): T =>
	Object.fromEntries(
		Object.entries(fields).filter(
			([, value]) =>
				value !== undefined && value !== null && !(Array.isArray(value) && value.length === 0),
		),
	) as T

const MEAL_STATUS: Record<string, string> = { proposed: "suggested", swapped: "accepted" }

export function mealRow(home: AgentHome, slot: FakeDoc) {
	const title = (dish: { recipeId?: string; title?: string }) =>
		dish.recipeId ? home.ctx.db.get(dish.recipeId)?.title : dish.title
	const dishes = dishesOf(slot).length > 0 ? dishesOf(slot) : [slot as { recipeId?: string }]
	return said({
		slotId: slot._id,
		date: slot.date,
		weekday: weekday(String(slot.date)),
		mealType: slot.mealType,
		status: MEAL_STATUS[String(slot.status)] ?? slot.status,
		title: dishes.map(title).filter(Boolean).join(", ") || undefined,
		recipeIds: dishes.flatMap((dish) => dish.recipeId ?? []),
	})
}

const mealsBetween = (home: AgentHome, from: string, to: string) =>
	live(home.ctx)
		.filter((slot) => String(slot.date) >= from && String(slot.date) <= to)
		.map((slot) => mealRow(home, slot))

const orient: ReadTool = {
	name: "orient",
	title: "Look around",
	description:
		"Start here. Answers today's date, how many the household cooks for, its time limits, its notes on people and food safety, the meals of the next 7 days, and how long the shopping list is.",
	input: object({}),
	read(home) {
		const { ctx } = home
		const home_ = household(home)
		const schedule = (home_?.schedule ?? {}) as Record<string, number | undefined>
		const date = today(home)
		const shopping = openList(ctx)
		const open = shopping ? liveItems(ctx, shopping._id).filter((line) => !line.checked) : []
		const notes = Object.fromEntries(
			ctx.db
				.all("contextDocs")
				.filter((doc) => String(doc.content ?? "").trim())
				.map((doc) => [doc.kind, doc.content]),
		)
		return said({
			household: home_?.name,
			today: date,
			weekday: weekday(date),
			units: home_?.measurementSystem ?? "metric",
			defaultServings: home_?.defaultServings,
			weeknightMaxMinutes: schedule.weeknightMaxMinutes,
			weekendMaxMinutes: schedule.weekendMaxMinutes,
			notes: Object.keys(notes).length > 0 ? notes : undefined,
			mealsNext7Days: mealsBetween(home, date, addDays(date, 6)),
			shoppingLinesOpen: open.length,
			firstSteps: home.canChange && isNew(ctx) ? SET_UP_FIRST : undefined,
		})
	},
}

const plan: ReadTool<{ from?: string; days?: number }> = {
	name: "plan",
	title: "Read the plan",
	description:
		"The planned meals from a day on, with the slotId other tools take. Status is suggested, accepted, skipped or cooked. A day without a dinner in the answer has none planned.",
	input: object({
		from: { type: "string", description: "YYYY-MM-DD; today when left out." },
		days: { type: "integer", minimum: 1, maximum: 62, description: "7 when left out." },
	}),
	read(home, { from = today(home), days = 7 }) {
		checkDate(from)
		const to = addDays(from, days - 1)
		return { from, to, meals: mealsBetween(home, from, to) }
	},
}

const searchable = (recipe: FakeDoc) =>
	[
		recipe.title,
		recipe.cuisine,
		...((recipe.tags as string[] | undefined) ?? []),
		...(
			(recipe.ingredients as Array<{ displayName?: string; raw?: string }> | undefined) ?? []
		).map((item) => item.displayName ?? item.raw),
	]
		.join(" ")
		.toLowerCase()

interface Search {
	query?: string
	maxMinutes?: number
	notMadeWithinDays?: number
	limit?: number
	offset?: number
}

const searchRecipes: ReadTool<Search> = {
	name: "search_recipes",
	title: "Search recipes",
	description:
		"The household's own recipes, without ingredients or steps (get_recipe has those). Leave query out for the whole library, the ones made longest ago or never first. Use it to choose meals, and before you add a recipe.",
	input: object({
		query: {
			type: "string",
			maxLength: 200,
			description: "Every word must be in the title, cuisine, tags or ingredients.",
		},
		maxMinutes: { type: "integer", minimum: 1, description: "Longest total time." },
		notMadeWithinDays: { type: "integer", minimum: 1, maximum: 3650 },
		limit: { type: "integer", minimum: 1, maximum: 100, description: "30 when left out." },
		offset: { type: "integer", minimum: 0, description: "Where the next page starts." },
	}),
	read(home, { query = "", maxMinutes, notMadeWithinDays, limit = 30, offset = 0 }) {
		const words = query.toLowerCase().split(/\s+/).filter(Boolean)
		const since = home.ctx.now() - (notMadeWithinDays ?? 0) * 86_400_000
		const inTitle = (recipe: FakeDoc) =>
			words.some((word) => String(recipe.title).toLowerCase().includes(word))
		const found = home.ctx.db
			.all("recipes")
			.filter((recipe) => recipe.deletedAt === undefined)
			.filter((recipe) => {
				const total = (recipe.times as { total?: number } | undefined)?.total
				if (maxMinutes !== undefined && (total === undefined || total > maxMinutes)) return false
				if (notMadeWithinDays !== undefined && Number(recipe.lastMadeAt ?? 0) > since) return false
				const words_ = words.length > 0 ? searchable(recipe) : ""
				return words.every((word) => words_.includes(word))
			})
			.sort(
				(a, b) =>
					Number(inTitle(b)) - Number(inTitle(a)) ||
					Number(a.lastMadeAt ?? 0) - Number(b.lastMadeAt ?? 0),
			)
		const next = offset + limit
		return said({
			total: found.length,
			recipes: found.slice(offset, next).map((recipe) => said(recipeSummary(recipe))),
			nextOffset: next < found.length ? next : undefined,
		})
	},
}

const getRecipe: ReadTool<{ id: string }> = {
	name: "get_recipe",
	title: "Read a recipe",
	description: "One recipe, whole, in the format create_recipe and update_recipe take.",
	input: object({ id: { type: "string" } }, ["id"]),
	read: (home, { id }) => said(wholeRecipe(rowOf(home, "recipes", id, "recipe"))),
}

const shop: ReadTool = {
	name: "shop",
	title: "Read the shopping list",
	description:
		"The open shopping list, with the itemId other tools take. The groceries of accepted meals are on it already, less what the pantry has.",
	input: object({}),
	read(home) {
		const open = openList(home.ctx)
		const lines = open ? liveItems(home.ctx, open._id) : []
		return {
			items: lines.map((line) =>
				said({
					itemId: line._id,
					name: line.displayName ?? line.name,
					amount: line.amount,
					unit: line.unit,
					aisle: line.category,
					checked: line.checked === true || undefined,
					forRecipes: (line.recipeSources as Array<{ recipeTitle: string }> | undefined)?.map(
						(source) => source.recipeTitle,
					),
				}),
			),
		}
	},
}

const pantry: ReadTool = {
	name: "pantry",
	title: "Read the pantry",
	description:
		"What the household has at home, with the itemId other tools take. A staple is always there; accepted meals leave these foods off the shopping list.",
	input: object({}),
	read: (home) => ({
		items: home.ctx.db
			.all("pantryItems")
			.filter((row) => row.removedAt === undefined)
			.map((row) =>
				said({
					itemId: row._id,
					name: row.displayName ?? row.name,
					aisle: row.category,
					staple: row.confidence === "staple" || undefined,
				}),
			),
	}),
}

const recentChanges: ReadTool<{ limit?: number }> = {
	name: "recent_changes",
	title: "Read recent changes",
	description:
		"What agents changed in this household, newest first, with the runId undo_run takes. Changes people made in the app aren't here.",
	input: object({
		limit: { type: "integer", minimum: 1, maximum: 50, description: "20 when left out." },
	}),
	read: (home, { limit = 20 }) => ({
		changes: agentLines(home.ctx)
			.sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
			.slice(0, limit)
			.map((row) =>
				said({
					runId: liveRunOf(row) && runOf(row),
					by: row.actor,
					what: row.summary,
					at: new Date(Number(row.createdAt)).toISOString(),
					undone: isUndone(row) || undefined,
					canUndo: canUndo(row, home.ctx.now()) || undefined,
				}),
			),
	}),
}

export const READ_TOOLS = [orient, plan, searchRecipes, getRecipe, shop, pantry, recentChanges]
