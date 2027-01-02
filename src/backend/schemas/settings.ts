// Edge parse for the Settings reads that are loosely typed: the signed-in user (`v.any()` on the
// backend) and the token list (typed, parsed here for one display shape). Owner: S10.
import { z } from "zod/mini"
import { agentAt } from "@/lib/agent-sites"

/** `users:getCurrentUser`: the app user (member rows carry this `_id`), or null when signed out. */
export const currentUserSchema = z.pipe(
	z.nullable(
		z.looseObject({
			_id: z.string(),
			name: z.nullish(z.string()),
			email: z.nullish(z.string()),
			image: z.nullish(z.string()),
			picture: z.nullish(z.string()),
		}),
	),
	z.transform((user) =>
		user
			? {
					id: user._id,
					name: user.name ?? null,
					email: user.email ?? null,
					/** Their picture, on the sign-in provider's server; null when they have none. */
					photo: user.image || null,
					/** Which of Buna's own pictures they go by without one. */
					picture: user.picture ?? null,
				}
			: null,
	),
)

export type CurrentUser = z.output<typeof currentUserSchema>

/** One row of `bearerAuth:listMyConnectionTokens`. Never a token value: only its label, class and prefix. */
const connectedTokenSchema = z.pipe(
	z.looseObject({
		_id: z.string(),
		label: z.string(),
		tokenClass: z.catch(z.enum(["full", "readonly"]), "full"),
		householdName: z.optional(z.string()),
		tokenPrefix: z.optional(z.string()),
		createdAt: z.number(),
		lastUsedAt: z.optional(z.number()),
		expiresAt: z.optional(z.number()),
		revokedAt: z.optional(z.number()),
		provenHost: z.optional(z.string()),
		onThisComputer: z.optional(z.boolean()),
	}),
	z.transform((row) => ({
		id: row._id,
		label: row.label,
		access: row.tokenClass,
		householdName: row.householdName ?? null,
		/** The token's first characters (not secret: the backend stores and lists them). */
		prefix: row.tokenPrefix ?? null,
		createdAt: row.createdAt,
		lastUsedAt: row.lastUsedAt ?? null,
		expiresAt: row.expiresAt ?? null,
		revoked: Boolean(row.revokedAt),
		/** The one site the app provably belongs to ("claude.ai"); its label is only what it calls itself. */
		provenHost: row.provenHost ?? null,
		/** It runs on the person's own computer, where another program can pass for it. */
		onThisComputer: row.onThisComputer === true,
	})),
)

/** The live ones: the backend lists those that were disconnected or ran out as well. */
export const connectedTokensSchema = z.pipe(
	z.array(connectedTokenSchema),
	z.transform((rows) =>
		rows.filter((row) => !row.revoked && !(row.expiresAt && row.expiresAt <= Date.now())),
	),
)

export type ConnectedToken = z.output<typeof connectedTokenSchema>

/** Whose agent this is, where its site is proven. */
export const agentOf = (token: ConnectedToken) => agentAt(token.provenHost, token.onThisComputer)

/** The agent that plans for them: one they can open and talk to before any other, the last to come by
 *  first. One that never did, or that only reads, can't plan. */
export const planningAgent = (tokens: readonly ConnectedToken[]): ConnectedToken | undefined => {
	const talks = (token: ConnectedToken) => Number(Boolean(agentOf(token)?.opens))
	return tokens
		.filter((token) => token.lastUsedAt !== null && token.access === "full")
		.sort((a, b) => talks(b) - talks(a) || Number(b.lastUsedAt) - Number(a.lastUsedAt))[0]
}

/** `context/docs:read_context`: the safety rules, one line each, without the list mark they are kept with. */
const ruleLine = z.pipe(
	z.string(),
	z.transform((line) => line.replace(/^- /u, "")),
)

export const safetyRulesSchema = z.pipe(
	z.looseObject({ docs: z.array(z.looseObject({ kind: z.string(), content: z.string() })) }),
	z.transform(({ docs }) =>
		(docs.find((doc) => doc.kind === "safety")?.content ?? "")
			.split("\n")
			.filter((line) => line.trim() !== "")
			.map((line) => ruleLine.parse(line)),
	),
)

/** `context/docs:listSafetyProposals`: the rules each suggestion writes and takes out, and whether
 *  there is no room for it. */
export const safetySuggestionsSchema = z.array(
	z.looseObject({
		id: z.string(),
		adds: z.array(ruleLine),
		removes: z.array(ruleLine),
		full: z.boolean(),
	}),
)

export type SafetySuggestion = z.output<typeof safetySuggestionsSchema>[number]
