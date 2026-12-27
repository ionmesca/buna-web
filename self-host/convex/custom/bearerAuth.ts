// Making a key for a person's own agent (Settings, Connected apps). The app sees the key once, in this
// answer; only its hash is kept (lib/agentKeys.ts). Listing and removing keys are the demo's own rules.
import { ConvexError, v } from "convex/values"
import { mutation } from "../_generated/server"
import { liveKeys, newKey } from "../lib/agentKeys"
import { theHousehold } from "../lib/home"
import { worldFor } from "../lib/host"
import { retrying, saveWorld } from "../lib/world"

const MOST_KEYS = 20

export const createBearerToken = mutation({
	args: {
		householdId: v.optional(v.string()),
		label: v.string(),
		tokenClass: v.union(v.literal("full"), v.literal("readonly")),
	},
	handler: async (ctx, { householdId, label: said, tokenClass }) =>
		retrying(ctx, async () => {
			const world = await worldFor(ctx, "bearerAuth:createBearerToken")
			const { db } = world
			const userId = String(db.get("fakeSession_virtual")?.userId)
			const home = theHousehold(db)
			const label = said.trim().slice(0, 60)
			if (!label) throw new ConvexError({ code: "invalid_label", message: "Give the key a name." })
			if (!home || (householdId !== undefined && householdId !== home._id))
				throw new ConvexError({ code: "forbidden", message: "That isn't this Buna's household." })
			if (liveKeys(db).filter((row) => row.userId === userId).length >= MOST_KEYS)
				throw new ConvexError({
					code: "too_many",
					message: "You have 20 keys. Remove one you don't use first.",
				})
			const { key, hash, prefix } = await newKey()
			const createdAt = Date.now()
			const tokenId = db.insert("bearerTokens", {
				userId,
				householdId: home._id,
				label,
				tokenClass,
				tokenHash: hash,
				tokenPrefix: prefix,
				createdAt,
			})
			await saveWorld(ctx, world)
			return {
				token: key,
				tokenId,
				tokenPrefix: prefix,
				label,
				tokenClass,
				householdId: home._id,
				householdName: home.name,
				createdAt,
			}
		}),
})
