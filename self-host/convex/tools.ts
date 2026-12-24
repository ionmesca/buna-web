// What a person's own agent calls, from a terminal or through Convex's MCP server
// (`npx convex run tools:<name> '<json>'`). These run as the Buna's owner and only with the
// deployment's admin key, so nothing here is reachable from the web. The recipe format is in
// self-host/AGENTS-RECIPES.md.
import { ConvexError, v } from "convex/values"
import { internalMutation, internalQuery, type QueryCtx } from "./_generated/server"
import { runRule } from "./lib/host"
import { OFF_ROWS } from "./lib/policy"
import { loadWorld, saveWorld, type World } from "./lib/world"

/** The world as the owner sees it: the person who claimed this Buna. */
async function ownersWorld(ctx: QueryCtx): Promise<World> {
	const world = await loadWorld(ctx, { ...OFF_ROWS, fakeSession: { userId: "nobody" } })
	const claim = world.db.all("instanceClaim").find((row) => row.state === "claimed")
	if (typeof claim?.claimedBy !== "string")
		throw new ConvexError({
			code: "unclaimed",
			message: "Claim this Buna first (admin:claimLink).",
		})
	world.db.patch("fakeSession_virtual", { userId: claim.claimedBy })
	return world
}

const asOwner = {
	read: (name: string, pick?: (result: unknown) => unknown) =>
		internalQuery({
			args: v.any(),
			handler: async (ctx, args) => {
				const result = runRule(await ownersWorld(ctx), name, args)
				return pick ? pick(result) : result
			},
		}),
	write: (name: string) =>
		internalMutation({
			args: v.any(),
			handler: async (ctx, args) => {
				const world = await ownersWorld(ctx)
				const result = runRule(world, name, args)
				await saveWorld(ctx, world)
				return result
			},
		}),
}

/** Adds one recipe. Answers its id and slug; the page is at <app>/recipes/<id>. */
export const addRecipe = asOwner.write("recipes:create")

/** Recipes whose title, cuisine, tags or ingredients hold every word of `query`. */
export const findRecipes = asOwner.read("recipes:search")

/** The library, newest first: `{ limit?, cursor? }`. */
export const listRecipes = asOwner.read("recipes:list")

/** One recipe, whole: `{ id }`. */
export const getRecipe = asOwner.read("recipes:getById")

/** Changes a recipe's title, servings, ingredients, steps or tips: `{ id, ...fields }`. */
export const updateRecipe = asOwner.write("recipes:update")

const day = (offset: number) =>
	new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)

/** The plan from today: `{ days? }` (default 7, at most 60). */
export const upcomingPlan = internalQuery({
	args: { days: v.optional(v.number()) },
	handler: async (ctx, { days = 7 }) =>
		runRule(await ownersWorld(ctx), "mealSlots:listUpcomingCalendar", {
			from: day(0),
			to: day(Math.min(Math.max(Math.round(days), 1), 60) - 1),
		}),
})

/**
 * Puts a recipe on a day: `{ slot: { date: "2027-01-05", mealType: "dinner", recipeId } }`. Replaces
 * what was planned there.
 */
export const planMeal = asOwner.write("mealSlots:replaceSlot")

/** The open shopping list with its items. */
export const shoppingList = asOwner.read("shoppingLists:getActiveListByHousehold")

/** Adds lines to the open shopping list: `{ items: ["2 limes", "Oat milk"] }`. A line already there is kept once. */
export const addToShoppingList = internalMutation({
	args: { items: v.array(v.string()) },
	handler: async (ctx, { items }) => {
		const world = await ownersWorld(ctx)
		const { listId } = runRule(world, "shoppingLists:createOrGetActiveList", {}) as {
			listId: string
		}
		const added = items
			.map((name) => name.trim())
			.filter(Boolean)
			.map((name) => runRule(world, "shoppingItems:addItem", { listId, name }))
		await saveWorld(ctx, world)
		return { listId, added: added.length }
	},
})
