// Whose call this is (Lead ruling 2026-10-04, whole-app privacy review): one person in their current
// household. A call ends the moment that changes (a sign-out, another person, a household switch),
// quietly, the way hanging up does, and nothing it heard is carried into the next scope. Voice
// consent stays as it is (per device, plan 1.9).
//
// Lift-later: Chat keeps the same scope from the same signal (S8, fix/s8-full ChatScope). One shared
// scope helper should replace both listeners once it lands on release.

/** One person in one household, or no one (signed out). */
export type VoiceScope = { user: string; household: string } | null

export const sameScope = (a: VoiceScope, b: VoiceScope): boolean =>
	a === b || (!!a && !!b && a.user === b.user && a.household === b.household)

/**
 * The rule. `was` is undefined until the page learns who is here: learning that ends nothing. From
 * then on, any other person, household or no one at all ends the call.
 */
export function scopeChanged(was: VoiceScope | undefined, next: VoiceScope): boolean {
	return was !== undefined && !sameScope(was, next)
}
