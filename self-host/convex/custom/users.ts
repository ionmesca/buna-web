// Deleting an account: after a dry run of the app's rule, the sign-in goes first (Better Auth user,
// sessions and password), so a failure later can never leave a password that still works; then the
// rule takes the person out of their households, as the person who asked.
import { ConvexError, v } from "convex/values"
import { components, internal } from "../_generated/api"
import { action } from "../_generated/server"
import { authComponent } from "../auth"

export const deleteAccount = action({
	args: {
		choices: v.optional(v.record(v.string(), v.union(v.literal("handoff"), v.literal("purge")))),
	},
	handler: async (ctx, args): Promise<unknown> => {
		const user = await authComponent.safeGetAuthUser(ctx)
		if (!user) throw new ConvexError({ code: "unauthorized", message: "Sign in first." })
		await ctx.runQuery(internal.rules.dryRun, { name: "users:deleteAccount", args })
		const page = { cursor: null, numItems: 100 }
		for (const model of ["session", "account"] as const)
			await ctx.runMutation(components.betterAuth.adapter.deleteMany, {
				input: { model, where: [{ field: "userId", value: user._id }] },
				paginationOpts: page,
			})
		await ctx.runMutation(components.betterAuth.adapter.deleteOne, {
			input: { model: "user", where: [{ field: "_id", value: user._id }] },
		})
		return ctx.runMutation(internal.rules.writeAs, {
			email: user.email,
			name: "users:deleteAccount",
			args,
		})
	},
})
