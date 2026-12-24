// Turns each of the app's rules into a Convex function: who is asking comes from the signed-in
// account, the rule runs on the loaded world, and a mutation saves what it changed.
import { ConvexError } from "convex/values"
import { fakeHandlers } from "../../../src/backend/fake/handlers"
import type { FakeHandlers } from "../../../src/backend/fake/live-queries"
import { internal } from "../_generated/api"
import { action, mutation, type QueryCtx, query } from "../_generated/server"
import { authComponent } from "../auth"
import { extraHandlers } from "./extra"
import { bringsSecret, OFF_ROWS, PUBLIC, REFUSED } from "./policy"
import { loadWorld, plain, saveWorld, type World } from "./world"

const HANDLERS: FakeHandlers = { ...fakeHandlers, ...extraHandlers }

export const hasRule = (name: string) => name in HANDLERS && !REFUSED.has(name)

/** The signed-in account's email, lower-cased, or null. */
async function callerEmail(ctx: QueryCtx): Promise<string | null> {
	const user = await authComponent.safeGetAuthUser(ctx)
	return typeof user?.email === "string" ? user.email.toLowerCase() : null
}

/** Loads the world with the caller in it; refuses a stranger anything but the public rules. */
export async function worldFor(ctx: QueryCtx, name: string): Promise<World> {
	const email = await callerEmail(ctx)
	const world = await loadWorld(ctx, { ...OFF_ROWS, fakeSession: { userId: "nobody" } })
	const user = email
		? world.db.all("users").find((row) => String(row.email).toLowerCase() === email)
		: undefined
	if (user) world.db.patch("fakeSession_virtual", { userId: user._id })
	else if (!PUBLIC.has(name))
		throw new ConvexError({ code: "unauthorized", message: "Sign in to this Buna first." })
	return world
}

export function runRule(world: World, name: string, args: unknown): unknown {
	if (!bringsSecret(name, args))
		throw new ConvexError({ code: "not_found", message: "That link isn't valid." })
	if (REFUSED.has(name))
		throw new ConvexError({ code: "not_available", message: "This Buna has no assistant." })
	const rule = HANDLERS[name]
	if (!rule) throw new ConvexError({ code: "not_found", message: `No function ${name}.` })
	return plain(rule({ db: world.db, now: Date.now }, (args ?? {}) as never))
}

export const hosted = {
	query: (name: string) =>
		query({
			handler: async (ctx, args) => runRule(await worldFor(ctx, name), name, args),
		}),
	mutation: (name: string) =>
		mutation({
			handler: async (ctx, args) => {
				const world = await worldFor(ctx, name)
				const result = runRule(world, name, args)
				await saveWorld(ctx, world)
				return result
			},
		}),
	/** The app calls these as actions; here they are one mutation, run with the caller's identity. */
	action: (name: string) =>
		action({
			handler: async (ctx, args): Promise<unknown> =>
				ctx.runMutation(internal.rules.write, { name, args }),
		}),
}
