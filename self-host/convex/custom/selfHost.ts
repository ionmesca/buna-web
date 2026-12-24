// The two ways an account is made on a self-hosted Buna: the owner's one-time claim link, and an
// invite link. The app's rule checks the link first, in a dry run; only then is the Better Auth
// account made, and the rule runs for real. The password never reaches the rule or the stored rows.
import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import { type ActionCtx, action } from "../_generated/server"
import { createAuth } from "../auth"
import { sha256 } from "../lib/hash"

type Coded = { ok: true; [key: string]: unknown } | { ok: false; code: string; message: string }

/** What the rule sees instead of the password: long enough to pass its length check, never stored. */
const MASK = "********"

/** Makes the Better Auth account; false when one with this email exists already. */
async function makeAccount(
	ctx: ActionCtx,
	input: { email: string; name: string; password: string },
) {
	try {
		await createAuth(ctx).api.signUpEmail({
			body: {
				email: input.email.trim().toLowerCase(),
				name: input.name.trim(),
				password: input.password,
			},
		})
		return true
	} catch (error) {
		if (/exist/i.test(String((error as Error)?.message ?? error))) return false
		throw error
	}
}

export const claimOwner = action({
	args: {
		attemptId: v.string(),
		email: v.string(),
		name: v.string(),
		password: v.string(),
		token: v.string(),
	},
	handler: async (ctx, args): Promise<Coded> => {
		const ruleArgs = { ...args, token: await sha256(args.token.trim()), password: MASK }
		return withPassword(ctx, "selfHost:claimOwner", ruleArgs, args.password)
	},
})

export const acceptInviteWithPassword = action({
	args: {
		attemptId: v.optional(v.string()),
		email: v.string(),
		inviteToken: v.string(),
		name: v.string(),
		password: v.string(),
	},
	handler: async (ctx, args): Promise<Coded> =>
		withPassword(
			ctx,
			"selfHost:acceptInviteWithPassword",
			{ ...args, password: MASK },
			args.password,
		),
})

/** The rule runs with the mask; the account is made with the real password. */
async function withPassword(
	ctx: ActionCtx,
	name: string,
	ruleArgs: Record<string, unknown>,
	password: string,
) {
	if (password.length < 8)
		return {
			ok: false as const,
			code: "invalid_input",
			message: "Use at least 8 characters for your password.",
		}
	const dry = (await ctx.runQuery(internal.rules.dryRun, { name, args: ruleArgs })) as Coded
	if (!dry.ok) return dry
	if (typeof ruleArgs.email !== "string" || typeof ruleArgs.name !== "string")
		throw new ConvexError({ code: "invalid_input", message: "Email and name are required." })
	// A retry after the account landed: the app knows the person, and the rule answers for it. Otherwise
	// a sign-in for this email must not exist yet, or the new person would get someone else's password.
	const retry = await ctx.runQuery(internal.rules.hasPerson, { email: ruleArgs.email })
	if (!retry && !(await makeAccount(ctx, { email: ruleArgs.email, name: ruleArgs.name, password })))
		return {
			ok: false as const,
			code: "email_in_use",
			message: "That email already has an account here. Sign in instead.",
		}
	return (await ctx.runMutation(internal.rules.write, { name, args: ruleArgs })) as Coded
}
