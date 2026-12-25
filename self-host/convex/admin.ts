// Commands for whoever runs this backend, from a terminal (`npx convex run admin:<name>`); none of
// them can be called from the web.
import { v } from "convex/values"
import { internal } from "./_generated/api"
import { internalAction, internalMutation, internalQuery } from "./_generated/server"
import { createAuth } from "./auth"
import { sha256 } from "./lib/hash"
import { loadWorld, retrying, saveWorld } from "./lib/world"

const DAY = 86_400_000

/**
 * The owner's one-time claim link: the first person to open it and sign up owns this Buna. Making a
 * new link kills every earlier one. Refused while the owner has an account; after they delete it,
 * a new owner can claim.
 *   npx convex run admin:claimLink
 */
export const claimLink = internalAction({
	args: {},
	handler: async (ctx): Promise<string> => {
		const bytes = crypto.getRandomValues(new Uint8Array(24))
		const token = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")
		await ctx.runMutation(internal.admin.storeClaim, { tokenHash: await sha256(token) })
		const site = (process.env.SITE_URL ?? "http://localhost:5173").replace(/\/$/, "")
		return `${site}/claim?token=${token}`
	},
})

/** Refused while the owner's account exists; once they delete it, a new owner can claim. */
export const storeClaim = internalMutation({
	args: { tokenHash: v.string() },
	handler: async (ctx, { tokenHash }) =>
		retrying(ctx, async () => {
			const world = await loadWorld(ctx, {})
			const claims = world.db.all("instanceClaim")
			const owner = claims.find((row) => row.state === "claimed")?.claimedBy
			if (typeof owner === "string" && world.db.get(owner))
				throw new Error("This Buna already has an owner. Ask them for an invite link instead.")
			for (const row of claims) world.db.delete(row._id)
			world.db.insert("instanceClaim", {
				token: tokenHash,
				state: "open",
				expiresAt: Date.now() + DAY,
			})
			await saveWorld(ctx, world)
		}),
})

/** How this Buna is doing, for the setup guide: is it claimed, and how much does it hold. */
export const status = internalQuery({
	args: {},
	handler: async (ctx) =>
		retrying(ctx, async () => {
			const world = await loadWorld(ctx, {}, { all: true })
			const count = (table: string) => world.db.all(table).length
			return {
				claimed: world.db.all("instanceClaim").some((row) => row.state === "claimed"),
				siteUrl: process.env.SITE_URL ?? null,
				secretSet: Boolean(process.env.BETTER_AUTH_SECRET),
				/** What the web app's /config.js needs to reach this backend. */
				webConfig: {
					convexUrl: process.env.CONVEX_CLOUD_URL ?? null,
					convexSiteUrl: process.env.CONVEX_SITE_URL ?? null,
				},
				people: count("users"),
				households: count("households"),
				recipes: count("recipes"),
				plannedMeals: count("mealSlots"),
			}
		}),
})

/**
 * A new password for someone who forgot theirs (the sign-in page tells them to ask whoever runs this
 * Buna). Signs them out everywhere. Pass the password from a prompt, not typed into chat:
 *   npx convex run admin:setPassword '{"email":"…","password":"…"}'
 */
export const setPassword = internalAction({
	args: { email: v.string(), password: v.string() },
	handler: async (ctx, { email, password }): Promise<string> => {
		if (password.length < 8) throw new Error("Use at least 8 characters.")
		const auth = await createAuth(ctx).$context
		const found = await auth.internalAdapter.findUserByEmail(email.trim().toLowerCase())
		if (!found) throw new Error("No account with that email on this Buna.")
		await auth.internalAdapter.updatePassword(found.user.id, await auth.password.hash(password))
		await auth.internalAdapter.deleteUserSessions(found.user.id)
		return `New password set for ${found.user.email}. They are signed out everywhere.`
	},
})
