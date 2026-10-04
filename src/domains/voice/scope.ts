// Whose call this is (Lead ruling 2026-10-04, whole-app privacy review): one person in their current
// household. A call ends the moment that changes (a sign-out, another person, a household switch),
// quietly, the way hanging up does, and nothing it heard is carried into the next scope. Voice
// consent stays as it is (per device, plan 1.9).
//
// Lift-later: Chat keeps the same scope from the same signal (S8, fix/s8-full ChatScope). One shared
// scope helper should replace both listeners once it lands on release.
import type { Loadable } from "@/backend"
import type { membershipFrom } from "@/domains/session"

/** The backend confirmed the person has no household (their last membership went). */
export const NO_HOUSEHOLD: unique symbol = Symbol("no household")

/**
 * Who is here, as far as the page knows: one person and their household (an id, NO_HOUSEHOLD once
 * the backend confirms there is none, null while that is unknown), or no one (signed out).
 */
export type VoiceScope = { user: string; household: string | typeof NO_HOUSEHOLD | null } | null

/**
 * The household for the rule: the current one when it has answered; NO_HOUSEHOLD when the session
 * gate's own reading (session `membershipFrom`) confirms there is none, which it does only once
 * `users:getCurrentUser` names the person, so the empty answer of the moment after sign-in stays
 * unknown; otherwise unknown (null). Chat reads household loss the same way.
 */
export function householdSeen(
	household: Loadable<{ id: string } | null>,
	membership: ReturnType<typeof membershipFrom>,
): string | typeof NO_HOUSEHOLD | null {
	if (household.status === "ready" && household.data) return household.data.id
	return membership === "none" ? NO_HOUSEHOLD : null
}

/**
 * The page knows right now whose call this would be: no one, or a person whose household has
 * answered (or is confirmed none). A household that was known but is not answering now does not
 * count: a switch can land unseen while it is quiet.
 */
export const scopeKnown = (scope: VoiceScope): boolean => scope === null || scope.household !== null

/**
 * The rule. `was` is undefined until the page learns who is here: learning that ends nothing.
 * From then on another person or no one ends the call at once, even while a household is still
 * loading; for the same person, another known household (or a confirmed none) ends it, and a
 * household not known yet keeps the one that was.
 */
export function nextScope(
	was: VoiceScope | undefined,
	seen: VoiceScope,
): { scope: VoiceScope; ends: boolean } {
	if (was === undefined) return { scope: seen, ends: false }
	if (was === null || seen === null) return { scope: seen, ends: was !== seen }
	if (seen.user !== was.user) return { scope: seen, ends: true }
	if (seen.household === null) return { scope: was, ends: false }
	return { scope: seen, ends: was.household !== null && was.household !== seen.household }
}
