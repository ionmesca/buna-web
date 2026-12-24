// Deleting an account: the app's rule takes the person out of their households, then their sign-in
// (Better Auth user, sessions and password) goes too.
import { v } from "convex/values"
import { components, internal } from "../_generated/api"
import { action } from "../_generated/server"
import { authComponent } from "../auth"

export const deleteAccount = action({
	args: {
		choices: v.optional(v.record(v.string(), v.union(v.literal("handoff"), v.literal("purge")))),
	},
	handler: async (ctx, args): Promise<unknown> => {
		const user = await authComponent.safeGetAuthUser(ctx)
		const result = await ctx.runMutation(internal.rules.write, {
			name: "users:deleteAccount",
			args,
		})
		if (user) {
			const page = { cursor: null, numItems: 100 }
			for (const model of ["session", "account"] as const)
				await ctx.runMutation(components.betterAuth.adapter.deleteMany, {
					input: { model, where: [{ field: "userId", value: user._id }] },
					paginationOpts: page,
				})
			await ctx.runMutation(components.betterAuth.adapter.deleteOne, {
				input: { model: "user", where: [{ field: "_id", value: user._id }] },
			})
		}
		return result
	},
})
