// Turns each of the app's rules into a Convex function: who is asking comes from the signed-in
// account, the rule runs on the loaded world, and a mutation saves what it changed.
import { ConvexError } from "convex/values"
import { fakeHandlers } from "../../../src/backend/fake/handlers"
import type { FakeHandlers } from "../../../src/backend/fake/live-queries"
import { setSequencePrefix } from "../../../src/backend/fake/sequence"
import { internal } from "../_generated/api"
import { action, mutation, type QueryCtx, query } from "../_generated/server"
import { authComponent } from "../auth"
import { extraHandlers } from "./extra"
import { homeHandlers, refusalFor } from "./home"
import { syncMealGroceries } from "./mealGroceries"
import { bringsSecret, OFF_ROWS, REFUSED, reachesProtectedRow } from "./policy"
import { asLoaded, changed, loadWorld, plain, retrying, saveWorld, type World } from "./world"

const HANDLERS: FakeHandlers = { ...fakeHandlers, ...extraHandlers, ...homeHandlers }

export const hasRule = (name: string) => name in HANDLERS && !REFUSED.has(name)

/** Per call: the caller's email, asked once even when the call runs again (lib/world.ts retrying). */
const emails = new WeakMap<object, Promise<string | null>>()

/** The signed-in account's email, lower-cased, or null. */
function callerEmail(ctx: QueryCtx): Promise<string | null> {
	const known = emails.get(ctx)
	if (known) return known
	const asked = authComponent
		.safeGetAuthUser(ctx)
		.then((user) => (typeof user?.email === "string" ? user.email.toLowerCase() : null))
	emails.set(ctx, asked)
	return asked
}

/**
 * Loads the world with the caller in it. A stranger gets the public rules only; so, but for joining
 * again and deleting their account, does someone who left the household or was removed from it.
 */
export async function worldFor(
	ctx: QueryCtx,
	name: string,
	asEmail?: string,
	options?: { all?: boolean },
): Promise<World> {
	const email = asEmail?.toLowerCase() ?? (await callerEmail(ctx))
	const world = await loadWorld(ctx, { ...OFF_ROWS, fakeSession: { userId: "nobody" } }, options)
	const user = email
		? world.db.all("users").find((row) => String(row.email).toLowerCase() === email)
		: undefined
	if (user) world.db.patch("fakeSession_virtual", { userId: user._id })
	const refusal = refusalFor(world.db, name, user?._id)
	if (refusal) throw new ConvexError(refusal)
	return world
}

const randomHex = (bytes: number) =>
	Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) =>
		b.toString(16).padStart(2, "0"),
	).join("")

export function runRule(world: World, name: string, args: unknown): unknown {
	if (!bringsSecret(name, args))
		throw new ConvexError({ code: "not_found", message: "That link isn't valid." })
	if (reachesProtectedRow(args))
		throw new ConvexError({ code: "forbidden", message: "That isn't something this can change." })
	if (REFUSED.has(name))
		throw new ConvexError({ code: "not_available", message: "This Buna has no assistant." })
	const rule = HANDLERS[name]
	if (!rule) throw new ConvexError({ code: "not_found", message: `No function ${name}.` })
	// Each call starts the demo's id counters again; a random prefix keeps run, undo and dish ids apart.
	setSequencePrefix(`${randomHex(8)}_`)
	const ctx = { db: world.db, now: Date.now }
	const result = plain(rule(ctx, (args ?? {}) as never))
	// Here rather than in each plan rule: Undo and an agent's tools change planned meals too.
	if (changed(world, "mealSlots")) syncMealGroceries(ctx, asLoaded(world, "mealSlots"))
	return result
}

export const hosted = {
	query: (name: string) =>
		query({
			handler: async (ctx, args) =>
				retrying(ctx, async () => runRule(await worldFor(ctx, name), name, args)),
		}),
	mutation: (name: string) =>
		mutation({
			handler: async (ctx, args) =>
				retrying(ctx, async () => {
					const world = await worldFor(ctx, name)
					const result = runRule(world, name, args)
					await saveWorld(ctx, world)
					return result
				}),
		}),
	/** The app calls these as actions; here they are one mutation, run with the caller's identity. */
	action: (name: string) =>
		action({
			handler: async (ctx, args): Promise<unknown> =>
				ctx.runMutation(internal.rules.write, { name, args }),
		}),
}
