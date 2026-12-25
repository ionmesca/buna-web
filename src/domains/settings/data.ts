// Settings reads: the signed-in person, the household's members and invites, offers waiting for
// this person, connected-app tokens, the household's cooking preferences as stored (unset stays
// unset: native "settings reports, never invents"), the household's hosted plan (null wherever
// nothing is sold) and where its owner goes to pay.
import {
	api,
	type BillingLinks,
	type Loadable,
	querySpec,
	runtimeConfig,
	useBackend,
	useBackendQuery,
} from "@/backend"
import { type PlanStatus, planStatusSchema } from "@/backend/schemas/billing"
import {
	householdDocSchema,
	householdSummariesSchema,
	inviteOffersSchema,
	invitesSchema,
	membersSchema,
} from "@/backend/schemas/household"
import { connectedTokensSchema, currentUserSchema } from "@/backend/schemas/settings"
import { mcpAddress } from "./rules"

export type {
	HouseholdSummary,
	InviteOfferRow,
	InviteRow,
	MemberRow,
} from "@/backend/schemas/household"
export type { ConnectedToken, CurrentUser } from "@/backend/schemas/settings"

const currentUserSpec = querySpec(api.users.getCurrentUser, {}, (raw) =>
	currentUserSchema.parse(raw),
)

/** The signed-in person as the backend's users table knows them (member rows use this id). */
export function useCurrentUser() {
	return useBackendQuery(currentUserSpec)
}

export function useMembers(householdId: string | null) {
	return useBackendQuery(
		householdId
			? querySpec(api.householdMembers.listHouseholdMembers, { householdId }, (raw) =>
					membersSchema.parse(raw),
				)
			: "skip",
	)
}

/** Pending invites, newest first. Owners only: the backend refuses everyone else, so others skip. */
export function useInvites(householdId: string | null, isOwner: boolean) {
	return useBackendQuery(
		householdId && isOwner
			? querySpec(
					api.householdInvites.listHouseholdInvites,
					{ householdId, status: "pending" },
					(raw) => invitesSchema.parse(raw),
				)
			: "skip",
	)
}

const householdsSpec = querySpec(api.householdMembers.listHouseholdsForUser, {}, (raw) =>
	householdSummariesSchema.parse(raw),
)

/** Every household this person belongs to, the default one first (Account › Households). */
export function useHouseholds() {
	return useBackendQuery(householdsSpec)
}

const offersSpec = querySpec(api.householdInvites.listMyInviteOffers, {}, (raw) =>
	inviteOffersSchema.parse(raw),
)

/** Invites addressed to this person that signing up did not join ("Waiting for you"). */
export function useInviteOffers() {
	return useBackendQuery(offersSpec)
}

const tokensSpec = querySpec(api.bearerAuth.listMyTokens, {}, (raw) =>
	connectedTokensSchema.parse(raw),
)

/** This person's live access tokens (revoked ones drop out), newest first. */
export function useTokens() {
	return useBackendQuery(tokensSpec)
}

/** The household's cooking preferences as stored; null where it never chose. */
export interface Preferences {
	servings: number | null
	weeknightMaxMinutes: number | null
	weekendMaxMinutes: number | null
	measurementSystem: "metric" | "us" | null
}

const preferencesSpec = querySpec(api.households.getHousehold, {}, (raw): Preferences | null => {
	const doc = householdDocSchema.parse(raw)
	if (!doc) return null
	return {
		servings: doc.defaultServings ?? null,
		weeknightMaxMinutes: doc.schedule?.weeknightMaxMinutes ?? null,
		weekendMaxMinutes: doc.schedule?.weekendMaxMinutes ?? null,
		measurementSystem: doc.measurementSystem ?? null,
	}
})

export function usePreferences(): Loadable<Preferences | null> {
	return useBackendQuery(preferencesSpec)
}

const planSpec = querySpec(api.billing.getStatus, {}, (raw) => planStatusSchema.parse(raw))

/** The household's hosted plan; null on a self-hosted install or with billing off (no plan shows). */
export function usePlan(): Loadable<PlanStatus | null> {
	return useBackendQuery(planSpec)
}

/** Where a plan owner pays or manages the plan; null where this app sells nothing. */
export function useBillingLinks(): BillingLinks | null {
	return useBackend().billing ?? null
}

/** Where agents connect: this backend's `/mcp` (a placeholder on the fake backend). */
export function useMcpAddress(): string {
	const config = runtimeConfig()
	return mcpAddress(config.status === "ready" ? config.convexSiteUrl : "https://api.example.org")
}
