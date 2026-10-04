// Whose call this is (Lead ruling 2026-10-04, whole-app privacy review): one person in their current
// household. A call ends the moment that changes (a sign-out, another person, a household switch),
// quietly, the way hanging up does, and nothing it heard is carried into the next scope. Voice
// consent stays as it is (per device, plan 1.9).
//
// Lift-later: Chat keeps the same scope from the same signal (S8, fix/s8-full ChatScope). One shared
// scope helper should replace both listeners once it lands on release.

/**
 * Who is here, as far as the page knows: one person and their household (null while it loads, or
 * for the moment after sign-in when the backend answers none), or no one (signed out).
 */
export type VoiceScope = { user: string; household: string | null } | null

/**
 * The rule. `was` is undefined until the page learns who is here: learning that ends nothing.
 * From then on another person or no one ends the call at once, even while a household is still
 * loading; for the same person, another known household ends it, and a household not known yet
 * keeps the one that was.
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
