// Internal entry points: the actions' one write, and the dry run the claim and invite sign-ups use
// to check a link before an account is made.
import { v } from "convex/values"
import { internalMutation, internalQuery } from "./_generated/server"
import { runRule, worldFor } from "./lib/host"
import { saveWorld } from "./lib/world"

export const write = internalMutation({
	args: { name: v.string(), args: v.any() },
	handler: async (ctx, { name, args }) => {
		const world = await worldFor(ctx, name)
		const result = runRule(world, name, args)
		await saveWorld(ctx, world)
		return result
	},
})

/** Runs a rule and throws its changes away: "would this claim or invite go through?" */
export const dryRun = internalQuery({
	args: { name: v.string(), args: v.any() },
	handler: async (ctx, { name, args }) => runRule(await worldFor(ctx, name), name, args),
})
