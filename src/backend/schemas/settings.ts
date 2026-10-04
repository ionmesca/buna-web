// Edge parse for the Settings reads that are loosely typed: the signed-in user (`v.any()` on the
// backend) and the token list (typed, parsed here for one display shape). Owner: S10.
import { z } from "zod"

/** `users:getCurrentUser`: the app user (member rows carry this `_id`), or null when signed out. */
export const currentUserSchema = z
	.looseObject({
		_id: z.string(),
		name: z.string().nullish(),
		email: z.string().nullish(),
		image: z.string().nullish(),
	})
	.nullable()
	.transform((user) =>
		user ? { id: user._id, name: user.name ?? null, email: user.email ?? null } : null,
	)

export type CurrentUser = z.output<typeof currentUserSchema>

/** One row of `bearerAuth:listMyTokens`. Never a token value: only its label, class and prefix. */
export const connectedTokenSchema = z
	.looseObject({
		_id: z.string(),
		label: z.string(),
		tokenClass: z.enum(["full", "readonly"]).catch("full"),
		householdName: z.string().optional(),
		tokenPrefix: z.string().optional(),
		createdAt: z.number(),
		lastUsedAt: z.number().optional(),
		expiresAt: z.number().optional(),
	})
	.transform((row) => ({
		id: row._id,
		label: row.label,
		access: row.tokenClass,
		householdName: row.householdName ?? null,
		/** The token's first characters (not secret: the backend stores and lists them). */
		prefix: row.tokenPrefix ?? null,
		createdAt: row.createdAt,
		lastUsedAt: row.lastUsedAt ?? null,
		expiresAt: row.expiresAt ?? null,
	}))

export const connectedTokensSchema = z.array(connectedTokenSchema)

export type ConnectedToken = z.output<typeof connectedTokenSchema>
