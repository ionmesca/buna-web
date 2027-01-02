// The agent tools that look through Buna's own recipes. Only this file and starterRecipes.ts load
// them, about 1 MB, so no other call pays for them.
import about from "../../catalog/about.json"
import recipes from "../../catalog/recipes.json"
import { internalMutation, internalQuery } from "../_generated/server"
import { call, readCall, writeCall } from "../lib/agentCalls"
import { shelfOf } from "../lib/bunaRecipes"
import type { About } from "../lib/catalogAbout"
import type { RecipeInput } from "../lib/recipeInput"

const SHELF = shelfOf(recipes as RecipeInput[], about as Record<string, About>)

export const read = internalQuery({
	args: call,
	handler: (ctx, sent) => readCall(ctx, sent, SHELF),
})

export const write = internalMutation({
	args: call,
	handler: (ctx, sent) => writeCall(ctx, sent, SHELF),
})
