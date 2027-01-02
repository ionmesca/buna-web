// Edge parse for a household's members and invites (loose, as in household.ts). Apart from it, so
// that the first load goes without them.
import { z } from "zod/mini"
import { roleSchema } from "./household"

/** One row of `householdMembers:listHouseholdMembers`, owners first. */
export const memberSchema = z.looseObject({
	userId: z.string(),
	displayName: z.string(),
	name: z.nullish(z.string()),
	email: z.nullish(z.string()),
	image: z.nullish(z.string()),
	/** Which of Buna's own pictures they go by without an image. */
	picture: z.nullish(z.string()),
	role: roleSchema,
	joinedAt: z.optional(z.number()),
})

export const membersSchema = z.array(memberSchema)

export type MemberRow = z.output<typeof memberSchema>

/** One row of `householdInvites:listHouseholdInvites`, newest first. */
export const inviteSchema = z.looseObject({
	token: z.string(),
	inviteeEmail: z.nullish(z.string()),
	role: roleSchema,
	status: z.string(),
	expiresAt: z.number(),
	createdAt: z.optional(z.number()),
})

export const invitesSchema = z.array(inviteSchema)

export type InviteRow = z.output<typeof inviteSchema>

/** One row of `householdInvites:listMyInviteOffers`: an invite waiting for this person's tap. */
export const inviteOfferSchema = z.looseObject({
	token: z.string(),
	householdId: z.string(),
	householdName: z.string(),
	inviterName: z.string(),
	role: roleSchema,
	expiresAt: z.number(),
	createdAt: z.optional(z.number()),
})

export const inviteOffersSchema = z.array(inviteOfferSchema)

export type InviteOfferRow = z.output<typeof inviteOfferSchema>

/** One row of `householdInvites:listPreparedInvites`: an agent got it ready, and no link exists yet. */
export const preparedInvitesSchema = z.array(
	z.looseObject({
		id: z.string(),
		name: z.string(),
		preparedBy: z.string(),
		preparedFor: z.optional(z.string()),
	}),
)

export type PreparedInviteRow = z.output<typeof preparedInvitesSchema>[number]

/** `createInvite` and `confirmPreparedInvite`: the token the link carries. */
export const createdInviteSchema = z.looseObject({ token: z.string(), expiresAt: z.number() })
