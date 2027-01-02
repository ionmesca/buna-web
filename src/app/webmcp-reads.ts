// The reads a browser agent gets beside the actions (webmcp.ts). An action names what it changes by
// id, and the page shows no ids, so without these an agent could ask for a change but never say
// which item it means. Same signed-in client as the screens, trimmed to what an agent acts on.
// Names follow the backend's MCP tools where the job and the input match.
import { z } from "zod/mini"
import type { ActionInput } from "@/actions/define"
import { inputSchemaOf } from "@/actions/input-schema"
import { api, type BackendClient, type Clock, type Id } from "@/backend"
import { collectionsListSchema } from "@/backend/schemas/library"
import { pantryListSchema } from "@/backend/schemas/pantry"
import { recipeSearchSchema } from "@/backend/schemas/plan"
import { recipeSchema } from "@/backend/schemas/recipe"
import { activeListSchema } from "@/backend/schemas/shopping"
import { mealsAround } from "@/domains/plan"

export interface AgentRead {
	name: string
	title: string
	description: string
	inputSchema: Record<string, unknown>
	/** The answer carries text imported from the web. */
	untrusted: boolean
	run(
		client: BackendClient,
		input: unknown,
		clock: Clock,
		signal?: AbortSignal,
	): Promise<Record<string, unknown>>
}

interface ReadDef<S extends ActionInput> extends Omit<AgentRead, "run" | "inputSchema"> {
	input: S
	read(client: BackendClient, input: z.output<S>, clock: Clock): Promise<Record<string, unknown>>
}

function defineRead<S extends ActionInput>({ input, read, ...rest }: ReadDef<S>): AgentRead {
	return {
		...rest,
		inputSchema: inputSchemaOf({ input }),
		// Never throws: a page tool that throws tells the agent nothing it can act on.
		async run(client, raw, clock, signal) {
			const parsed = z.safeParse(input, raw ?? {})
			if (!parsed.success) return { ok: false, message: `Invalid input. ${issues(parsed.error)}` }
			try {
				return { ok: true, ...(await unlessStopped(read(client, parsed.data, clock), signal)) }
			} catch {
				return { ok: false, message: UNREAD }
			}
		},
	}
}

const UNREAD = "Buna couldn't read that. Check any id you gave, then try again."

/** The answer, or a throw once the agent stops waiting: offline, a query waits for the connection. */
function unlessStopped<T>(answer: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
	if (!signal) return answer
	const stopped = new Promise<never>((_, reject) => {
		if (signal.aborted) reject(signal.reason)
		signal.addEventListener("abort", () => reject(signal.reason), { once: true })
	})
	return Promise.race([answer, stopped])
}

const issues = ({ issues }: { issues: ReadonlyArray<{ path: PropertyKey[]; message: string }> }) =>
	issues.map((i) => `${i.path.map(String).join(".") || "input"}: ${i.message}`).join("; ")

const described = <T extends z.ZodMiniType>(schema: T, description: string) =>
	schema.check(z.describe(description)) as T

const readPlan = defineRead({
	name: "read_plan",
	title: "Read the plan",
	description:
		"Use when you need the household's meals: day, meal, dish and status, one row per dish, from today on, or from earlier days too. Gives the slotId, dishId, version and alternatives the plan actions take.",
	untrusted: true,
	input: z.strictObject({
		days: described(
			z._default(z.int().check(z.gte(1), z.lte(28)), 14),
			"How many days from today on, 1 to 28. 14 when left out.",
		),
		pastDays: described(
			z._default(z.int().check(z.gte(0), z.lte(45)), 0),
			"How many days before today as well, up to 45. None when left out.",
		),
	}),
	async read(client, { days, pastDays }, clock) {
		const { ref, args, parse } = mealsAround(clock.now(), pastDays, days - 1)
		const { today, meals } = parse(await client.query(ref, args))
		return {
			today,
			meals: meals.map((meal) => ({
				date: meal.date,
				mealType: meal.mealType,
				title: meal.title,
				status: meal.status,
				slotId: meal.slotId,
				dishId: meal.dishId,
				recipeId: meal.recipeId,
				totalMinutes: meal.totalMinutes,
				version: meal.version,
				...(meal.alternatives.length > 0 && {
					alternatives: meal.alternatives.map(({ index, title, reason }) => ({
						alternativeIndex: index,
						title,
						reason,
					})),
				}),
			})),
		}
	},
})

const readShoppingList = defineRead({
	name: "read_shopping_list",
	title: "Read the shopping list",
	description:
		"Use when you need what is on the shopping list: each item's name, amount (or `amounts`, the parts that have no common total), whether it is checked, and the itemId and version the shopping actions take.",
	untrusted: true,
	input: z.strictObject({}),
	async read(client) {
		const active = activeListSchema.parse(
			await client.query(api.shoppingLists.getActiveListByHousehold, {}),
		)
		const items = (active?.items ?? []).map((item) => ({
			itemId: item._id,
			name: item.displayName ?? item.name,
			amount: item.amount,
			unit: item.unit,
			amounts: item.amounts,
			checked: item.checked,
			version: item.version,
		}))
		return { listId: active?.list._id, items }
	},
})

const readPantry = defineRead({
	name: "read_pantry",
	title: "Read the pantry",
	description:
		"Use when you need what the household keeps on hand, with the itemId and version the pantry actions take.",
	untrusted: true,
	input: z.strictObject({}),
	async read(client) {
		const { items } = pantryListSchema.parse(await client.query(api.pantryItems.listItems, {}))
		return {
			items: items.map((item) => ({
				itemId: item._id,
				name: item.displayName ?? item.name,
				confidence: item.confidence,
				version: item.version,
			})),
		}
	},
})

const searchRecipes = defineRead({
	name: "search_recipes",
	title: "Search recipes",
	description:
		"Use when you need a recipe from the household's Library, by words in its title, ingredients or cuisine. Gives the recipeId other tools take.",
	untrusted: true,
	input: z.strictObject({
		query: described(z.string().check(z.minLength(1)), "Words to look for, such as chicken soup."),
		limit: described(
			z._default(z.int().check(z.gte(1), z.lte(20)), 10),
			"How many recipes, 1 to 20. 10 when left out.",
		),
	}),
	async read(client, { query, limit }) {
		const found = recipeSearchSchema.parse(await client.query(api.recipes.search, { query, limit }))
		return {
			recipes: found.map((recipe) => ({
				recipeId: recipe._id,
				title: recipe.title,
				cuisine: recipe.cuisine,
				totalMinutes: recipe.times?.total,
			})),
		}
	},
})

const getRecipe = defineRead({
	name: "get_recipe",
	title: "Read a recipe",
	description: "Use when you need one recipe in full: servings, times, ingredients and steps.",
	untrusted: true,
	input: z.strictObject({
		id: described(z.string().check(z.minLength(1)), "The recipeId, from another tool's answer."),
	}),
	async read(client, { id }) {
		const recipe = recipeSchema.parse(
			await client.query(api.recipes.getById, { id: id as Id<"recipes"> }),
		)
		if (!recipe) return { ok: false, message: "This household has no recipe with that id." }
		return {
			recipeId: recipe.id,
			title: recipe.title,
			servings: recipe.servings,
			times: recipe.times,
			ingredients: recipe.ingredients.map(({ label, amount, unit, notes }) => ({
				name: label,
				amount,
				unit,
				notes,
			})),
			steps: recipe.steps.map((step) => step.text),
		}
	},
})

const listCollections = defineRead({
	name: "list_collections",
	title: "List collections",
	description:
		"Use when you need the household's recipe collections and the collectionId that filing a recipe takes.",
	untrusted: false,
	input: z.strictObject({}),
	async read(client) {
		const answer = collectionsListSchema.parse(await client.query(api.collections.list, {}))
		if (!("collections" in answer)) return { ok: false, message: UNREAD }
		return {
			collections: answer.collections
				.filter((collection) => collection.deletedAt === undefined)
				.map(({ id, name, count }) => ({ collectionId: id, name, recipes: count })),
		}
	},
})

export const agentReads: readonly AgentRead[] = [
	readPlan,
	readShoppingList,
	readPantry,
	searchRecipes,
	getRecipe,
	listCollections,
]
