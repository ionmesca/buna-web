// Edge parse for Session reads whose backend return is `v.any()` (loose: unknown fields pass). Shapes
// follow the backend source (householdInvites.getInviteDetails, householdMembers
// .listHouseholdsForUser, users.getCurrentUser, agent/onboarding.getState). Owner: S1.
import { z } from "zod"

/** `householdInvites:getInviteDetails`: public, so it names the household but never the invitee's account. */
export const inviteDetailsSchema = z
	.looseObject({
		token: z.string(),
		householdId: z.string(),
		householdName: z.string(),
		inviterName: z.string(),
		inviteeEmail: z.string().nullable().default(null),
		role: z.enum(["owner", "member"]),
		status: z.enum(["pending", "accepted", "expired", "revoked"]),
		expiresAt: z.number(),
	})
	.nullable()

export type InviteDetails = NonNullable<z.output<typeof inviteDetailsSchema>>

/** `householdMembers:listHouseholdsForUser`: `[]` for a person with none, or one not known yet. */
export const householdSummariesSchema = z.array(
	z.looseObject({
		householdId: z.string(),
		name: z.string(),
		role: z.string(),
		isDefault: z.boolean().default(false),
	}),
)

export type HouseholdSummary = z.output<typeof householdSummariesSchema>[number]

/** `users:getCurrentUser`: null until the backend can tie the request to an account. */
export const currentUserSchema = z
	.looseObject({ _id: z.string(), name: z.string().nullable(), email: z.string().nullable() })
	.nullable()
	.transform((user) => (user ? { id: user._id, name: user.name, email: user.email } : null))

export type CurrentUser = z.output<typeof currentUserSchema>

/** `agent/onboarding:getState`, as far as the session gate reads it. */
export const onboardingStateSchema = z
	.looseObject({ isFirstSession: z.boolean(), quickSet: z.unknown().nullable().default(null) })
	.transform((state) => ({
		isFirstSession: state.isFirstSession,
		answered: state.quickSet !== null,
	}))

export type OnboardingState = z.output<typeof onboardingStateSchema>

/** `selfHost:claimOwner` and `selfHost:acceptInviteWithPassword`: refusals are in band, coded. */
export const codedResultSchema = z.union([
	z.looseObject({ ok: z.literal(true) }),
	z.looseObject({ ok: z.literal(false), code: z.string(), message: z.string().default("") }),
])

export type CodedResult = z.output<typeof codedResultSchema>
