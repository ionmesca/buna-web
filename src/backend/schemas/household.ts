// Edge parse for the household reads whose backend return is `v.any()` or loosely typed (loose:
// unknown fields pass, missing optional ones default). Shapes follow native's HouseholdModels.swift
// and the backend's householdMembers.ts / householdInvites.ts. Owner: S10.
import { z } from "zod/mini"

const role = z.catch(z.enum(["owner", "member"]), "member")

/** `households:getHousehold`: the slice the web reads. The backend coerces a missing system to metric. */
export const householdDocSchema = z.nullable(
	z.looseObject({
		householdId: z.string(),
		name: z.string(),
		defaultServings: z.optional(z.number()),
		displayLanguage: z.optional(z.string()),
		measurementSystem: z.catch(z.optional(z.enum(["metric", "us"])), undefined),
		schedule: z.optional(
			z.looseObject({
				weeknightMaxMinutes: z.optional(z.number()),
				weekendMaxMinutes: z.optional(z.number()),
			}),
		),
		updatedAt: z.optional(z.number()),
	}),
)

export type HouseholdDoc = z.output<typeof householdDocSchema>

/** One row of `householdMembers:listHouseholdsForUser` (`[]` for a person with no household). */
export const householdSummarySchema = z.looseObject({
	householdId: z.string(),
	name: z.string(),
	role,
	isDefault: z._default(z.boolean(), false),
})

export const householdSummariesSchema = z.array(householdSummarySchema)

export type HouseholdSummary = z.output<typeof householdSummarySchema>

/** One row of `householdMembers:listHouseholdMembers`, owners first. */
export const memberSchema = z.looseObject({
	userId: z.string(),
	displayName: z.string(),
	name: z.nullish(z.string()),
	email: z.nullish(z.string()),
	image: z.nullish(z.string()),
	role,
	joinedAt: z.optional(z.number()),
})

export const membersSchema = z.array(memberSchema)

export type MemberRow = z.output<typeof memberSchema>

/** One row of `householdInvites:listHouseholdInvites`, newest first. */
export const inviteSchema = z.looseObject({
	token: z.string(),
	inviteeEmail: z.nullish(z.string()),
	role,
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
	role,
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
