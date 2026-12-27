// Buna's own recipes on a self-hosted Buna (self-host/convex/custom/starterRecipes.ts). The hosted
// backend has no such functions, its catalog is imported instead, so its map (api.gen.ts) can't name
// them and they are typed here. Their doors show only without the assistant (assistant.ts).
import { makeFunctionReference } from "convex/server"

export const starterRecipes = {
	/** Adds every one the household doesn't have yet. */
	addAll: makeFunctionReference<"action", Record<string, never>, { added: number }>(
		"starterRecipes:addAll",
	),
	/** Adds one by its name at heybuna.com, or answers the copy already here. */
	addOne: makeFunctionReference<"mutation", { slug: string; changeRunId?: string }, unknown>(
		"starterRecipes:addOne",
	),
}
