// Internal entry points: the actions' one write, and the dry run the claim and invite sign-ups use
// to check a link before an account is made.
import { v } from "convex/values"
import { internalMutation, internalQuery } from "./_generated/server"
import { runRule, worldFor } from "./lib/host"
import { retrying, saveWorld } from "./lib/world"

export const write = internalMutation({
	args: { name: v.string(), args: v.any() },
	handler: async (ctx, { name, args }) =>
		retrying(ctx, async () => {
			const world = await worldFor(ctx, name)
			const result = runRule(world, name, args)
			await saveWorld(ctx, world)
			return result
		}),
})

/** The write for a person whose sign-in is already gone: deleting an account (custom/users.ts). */
export const writeAs = internalMutation({
	args: { email: v.string(), name: v.string(), args: v.any() },
	handler: async (ctx, { email, name, args }) =>
		retrying(ctx, async () => {
			const world = await worldFor(ctx, name, email)
			const result = runRule(world, name, args)
			await saveWorld(ctx, world)
			return result
		}),
})

/** Whether the app already has a person with this email (a claim or invite being retried). */
export const hasPerson = internalQuery({
	args: { email: v.string() },
	handler: async (ctx, { email }) =>
		retrying(ctx, async () => {
			const world = await worldFor(ctx, "selfHost:instanceStatus")
			const wanted = email.trim().toLowerCase()
			return world.db.all("users").some((row) => String(row.email).toLowerCase() === wanted)
		}),
})

/** Runs a rule and throws its changes away: "would this claim or invite go through?" */
export const dryRun = internalQuery({
	args: { name: v.string(), args: v.any() },
	handler: async (ctx, { name, args }) =>
		retrying(ctx, async () => runRule(await worldFor(ctx, name), name, args)),
})
