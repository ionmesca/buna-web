// "Download my data": the household's rows as one JSON file in file storage. A self-hosted Buna is
// one household (its rules don't split plans or lists by household), so that is everything shared,
// plus the caller's own account row. Other people's accounts and the instance's own rows stay out.
import { v } from "convex/values"
import { internal } from "../_generated/api"
import { action, internalMutation, internalQuery } from "../_generated/server"
import { worldFor } from "../lib/host"
import { toStored } from "../lib/pictures"

export const exportHouseholdData = action({
	args: { householdId: v.optional(v.string()) },
	handler: async (ctx) => {
		const rows = await ctx.runQuery(internal.custom.dataExport.allRows, {})
		const body = JSON.stringify({ exportedAt: Date.now(), rows }, null, 2)
		const storageId = await ctx.storage.store(new Blob([body], { type: "application/json" }))
		// Its address opens for anyone who has it, so the file goes after an hour.
		await ctx.scheduler.runAfter(60 * 60 * 1000, internal.custom.dataExport.removeFile, {
			storageId,
		})
		return { generatedAt: Date.now(), storageId, url: await ctx.storage.getUrl(storageId) }
	},
})

/** Rows about the install, not the household: sign-in secrets, agents' keys, the claim, invite links, switches. */
const INSTANCE_ONLY = new Set([
	"fakeSession",
	"authAccounts",
	"bearerTokens",
	"instanceClaim",
	"householdInvites",
	"instance",
	"instanceEnv",
	"signInOptions",
])

export const allRows = internalQuery({
	args: {},
	handler: async (ctx) => {
		const world = await worldFor(ctx, "dataExport:exportHouseholdData", undefined, { all: true })
		const me = String(world.db.get("fakeSession_virtual")?.userId)
		const keep = (table: string, doc: Record<string, unknown>) =>
			!INSTANCE_ONLY.has(table) &&
			(table === "users"
				? doc._id === me
				: doc.userId === undefined || doc.userId === me || doc.householdId !== undefined)
		const out: Record<string, unknown[]> = {}
		for (const [table, rows] of world.tables) {
			const kept = [...rows.entries()]
				.filter(([key, doc]) => !key.endsWith("_virtual") && keep(table, doc))
				// A shared list's link opens for anyone who has it.
				.map(([, { shareToken: _token, ...doc }]) => JSON.parse(toStored(doc)))
			if (kept.length > 0) out[table] = kept
		}
		return out
	},
})

export const removeFile = internalMutation({
	args: { storageId: v.id("_storage") },
	handler: async (ctx, { storageId }) => ctx.storage.delete(storageId),
})
