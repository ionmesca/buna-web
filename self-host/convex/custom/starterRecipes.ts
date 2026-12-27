// Buna's own recipes (self-host/catalog/recipes.json), added from the app: all of them from the
// Library's +, or one from a Save button at heybuna.com. Only this file loads the recipes, about 1 MB,
// so no other call pays for them. The hosted app has no such functions: its Save is an import.
import { v } from "convex/values"
import recipes from "../../catalog/recipes.json"
import { internal } from "../_generated/api"
import { action, internalMutation, mutation } from "../_generated/server"
import { addStarter, addStarters } from "../lib/extra"
import { worldFor } from "../lib/host"
import type { RecipeInput } from "../lib/recipeInput"
import { retrying, saveWorld } from "../lib/world"

const STARTERS = recipes as RecipeInput[]

/** Recipes one write adds: well inside Convex's limits on what a write may read and take. */
const BATCH = 40

/** Adds every one the household doesn't have. Run again after a stop, it adds the rest. */
export const addAll = action({
	args: {},
	handler: async (ctx): Promise<{ added: number }> => {
		let added = 0
		for (let from = 0; from < STARTERS.length; from += BATCH)
			added += await ctx.runMutation(internal.custom.starterRecipes.addBatch, { from })
		return { added }
	},
})

export const addBatch = internalMutation({
	args: { from: v.number() },
	handler: async (ctx, { from }) =>
		retrying(ctx, async () => {
			const world = await worldFor(ctx, "recipes:create")
			const batch = STARTERS.slice(from, from + BATCH)
			const { added } = addStarters({ db: world.db, now: Date.now }, batch)
			await saveWorld(ctx, world)
			return added
		}),
})

export const addOne = mutation({
	args: { slug: v.string(), changeRunId: v.optional(v.string()) },
	handler: async (ctx, args) =>
		retrying(ctx, async () => {
			const world = await worldFor(ctx, "recipes:create")
			const result = addStarter({ db: world.db, now: Date.now }, STARTERS, args)
			await saveWorld(ctx, world)
			return result
		}),
})
