// Edge parse for the household reads whose backend return is `v.any()` or loosely typed (loose:
// unknown fields pass, missing optional ones default). Shapes follow native's HouseholdModels.swift
// and the backend's householdMembers.ts / householdInvites.ts. Owner: S10.
import { z } from "zod"

const role = z.enum(["owner", "member"]).catch("member")

/** `households:getHousehold`: the slice the web reads. The backend coerces a missing system to metric. */
export const householdDocSchema = z
	.looseObject({
		householdId: z.string(),
		name: z.string(),
		defaultServings: z.number().optional(),
		displayLanguage: z.string().optional(),
		measurementSystem: z.enum(["metric", "us"]).optional().catch(undefined),
		schedule: z
			.looseObject({
				weeknightMaxMinutes: z.number().optional(),
				weekendMaxMinutes: z.number().optional(),
			})
			.optional(),
		updatedAt: z.number().optional(),
	})
	.nullable()

export type HouseholdDoc = z.output<typeof householdDocSchema>

/** One row of `householdMembers:listHouseholdsForUser` (`[]` for a person with no household). */
export const householdSummarySchema = z.looseObject({
	householdId: z.string(),
	name: z.string(),
	role,
	isDefault: z.boolean().default(false),
})

export const householdSummariesSchema = z.array(householdSummarySchema)

export type HouseholdSummary = z.output<typeof householdSummarySchema>

/** One row of `householdMembers:listHouseholdMembers`, owners first. */
export const memberSchema = z.looseObject({
	userId: z.string(),
	displayName: z.string(),
	name: z.string().nullish(),
	email: z.string().nullish(),
	image: z.string().nullish(),
	role,
	joinedAt: z.number().optional(),
})

export const membersSchema = z.array(memberSchema)

export type MemberRow = z.output<typeof memberSchema>

/** One row of `householdInvites:listHouseholdInvites`, newest first. */
export const inviteSchema = z.looseObject({
	token: z.string(),
	inviteeEmail: z.string().nullish(),
	role,
	status: z.string(),
	expiresAt: z.number(),
	createdAt: z.number().optional(),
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
	createdAt: z.number().optional(),
})

export const inviteOffersSchema = z.array(inviteOfferSchema)

export type InviteOfferRow = z.output<typeof inviteOfferSchema>

/** `householdInvites:createInvite`: the token the link carries. */
export const createdInviteSchema = z.looseObject({ token: z.string(), expiresAt: z.number() })
