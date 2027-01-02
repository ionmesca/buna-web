// Settings reads: the signed-in person, the household's members and invites, offers waiting for
// this person, connected-app tokens, the household's cooking preferences as stored (unset stays
// unset: native "settings reports, never invents"), the household's hosted plan (null wherever
// nothing is sold) and where its owner goes to pay.
import {
	api,
	type BillingLinks,
	type Loadable,
	querySpec,
	useBackend,
	useBackendQuery,
} from "@/backend"
import { type PlanStatus, planStatusSchema } from "@/backend/schemas/billing"
import { householdDocSchema, householdSummariesSchema } from "@/backend/schemas/household"
import {
	inviteOffersSchema,
	invitesSchema,
	membersSchema,
	preparedInvitesSchema,
} from "@/backend/schemas/household-people"
import {
	connectedTokensSchema,
	safetyRulesSchema,
	safetySuggestionsSchema,
} from "@/backend/schemas/settings"
import { shareCredentialSchema } from "@/backend/schemas/shared-list"

export type { HouseholdSummary } from "@/backend/schemas/household"
export type {
	InviteOfferRow,
	InviteRow,
	MemberRow,
	PreparedInviteRow,
} from "@/backend/schemas/household-people"
export type { ConnectedToken, CurrentUser, SafetySuggestion } from "@/backend/schemas/settings"

export { useCurrentUser, useSignedInPerson } from "./status"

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

/** Invites the household's agents got ready, newest first. An owner's tap makes the link. */
export function usePreparedInvites(householdId: string | null, isOwner: boolean) {
	return useBackendQuery(
		householdId && isOwner
			? querySpec(api.householdInvites.listPreparedInvites, { householdId }, (raw) =>
					preparedInvitesSchema.parse(raw),
				)
			: "skip",
	)
}

const shoppingLinkSpec = querySpec(
	api.shoppingLists.getActiveListShareCredential,
	{},
	(raw) => shareCredentialSchema.parse(raw) !== null,
)

/** Whether the household's shopping list has a link that somebody may hold. */
export function useHasShoppingLink(isOwner: boolean): boolean {
	const state = useBackendQuery(isOwner ? shoppingLinkSpec : "skip")
	return state.status === "ready" && state.data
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

const tokensSpec = querySpec(api.bearerAuth.listMyConnectionTokens, {}, (raw) =>
	connectedTokensSchema.parse(raw),
)

/** This person's live access tokens (revoked ones drop out), newest first. */
export function useTokens(asked = true) {
	return useBackendQuery(asked ? tokensSpec : "skip")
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

const safetySpec = querySpec(api.context.docs.read_context, {}, (raw) =>
	safetyRulesSchema.parse(raw),
)

/** What nobody here may be served: the household's safety rules, a line each. */
export function useSafetyRules() {
	return useBackendQuery(safetySpec)
}

const safetySuggestionsSpec = querySpec(api.context.docs.listSafetyProposals, {}, (raw) =>
	safetySuggestionsSchema.parse(raw),
)

/** Safety rules Buna suggests from what was said in chat. None counts until somebody here says yes. */
export function useSafetySuggestions() {
	return useBackendQuery(safetySuggestionsSpec)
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
