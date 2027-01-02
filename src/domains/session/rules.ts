// Session's pure rules (no React, no backend): the gate that decides what a person may see, the
// `next` sanitiser for sign-in. The first paint needs these; what only a form needs is in form-rules.ts.

import { safeNext } from "./return-path"

export { SIGN_IN_PATH, safeNext, signInThen } from "./return-path"

/** Where a household that has done nothing yet starts (S2 owns the steps). */
export const ONBOARDING_ENTRY = "/onboarding/who"

// ---------------------------------------------------------------------------
// The gate
// ---------------------------------------------------------------------------

/**
 * Open to anyone: the session pages, the self-host Setup page and a shared Shopping list. The approval
 * pages ask for sign-in themselves: they need neither a household nor onboarding, and "Switch account"
 * has to reach Google's account picker.
 */
const PUBLIC_PATHS = [
	/^\/sign-in\/?$/,
	/^\/claim\/?$/,
	/^\/join\/?$/,
	/^\/setup\/?$/,
	/^\/authorize\/?$/,
	/^\/device\/?$/,
	/^\/shopping\/[^/]+\/?$/,
]
/** Reachable with no household: the way to deleting the account. */
const NO_HOUSEHOLD_PATHS = [/^\/settings\/(account|delete-account)\/?$/]
/** Reachable while onboarding is due: onboarding itself, Settings, and saving the catalog recipe that
 *  brought the person here, which then waits in their Library. */
const ONBOARDING_PATHS = [/^\/onboarding(\/|$)/]
const DURING_ONBOARDING_PATHS = [...ONBOARDING_PATHS, /^\/settings(\/|$)/, /^\/save\/[^/]+\/?$/]

const matches = (patterns: readonly RegExp[], path: string) => patterns.some((p) => p.test(path))

export type Membership = "unknown" | "present" | "none"
export type OnboardingNeed = "unknown" | "needed" | "done"

export interface GateInput {
	/** The location's pathname. */
	path: string
	/** Pathname plus search, for the return trip after sign-in. */
	href: string
	/** `presumed`: still restoring, on a device whose account kept its screens (sessionState). */
	session: SessionState
	households: Membership
	onboarding: OnboardingNeed
}

export type SessionState = "loading" | "presumed" | "signedOut" | "signedIn"

/** The gate's view of a session: a presumed one enters at once, as the iPhone app does. */
export function sessionState(session: { status: SessionState; presumed?: string }): SessionState {
	return session.status === "loading" && session.presumed ? "presumed" : session.status
}

export type Gate =
	| { kind: "enter" }
	| { kind: "wait" }
	| { kind: "signIn"; next: string }
	| { kind: "noHousehold" }
	| { kind: "onboarding"; to: string }

/**
 * What the app shows for this person on this path. Loading memberships or onboarding state never
 * blocks (no spinner on the happy path, as native's HouseholdGuard); only a restoring session waits,
 * and not even that on a device whose account kept its screens (it goes to sign-in if it ends).
 */
export function gateFor(input: GateInput): Gate {
	if (matches(PUBLIC_PATHS, input.path)) return { kind: "enter" }
	if (input.session === "loading") return { kind: "wait" }
	// Onboarding drafts and names are the signed-in person's: it waits for the session to say who.
	if (input.session === "presumed" && matches(ONBOARDING_PATHS, input.path)) return { kind: "wait" }
	if (input.session === "signedOut") return { kind: "signIn", next: safeNext(input.href) }
	if (input.households === "none")
		return matches(NO_HOUSEHOLD_PATHS, input.path) ? { kind: "enter" } : { kind: "noHousehold" }
	if (input.onboarding === "needed" && !matches(DURING_ONBOARDING_PATHS, input.path))
		return { kind: "onboarding", to: ONBOARDING_ENTRY }
	return { kind: "enter" }
}

/**
 * Whether the signed-in person has a household. `householdMembers:listHouseholdsForUser` answers
 * `[]` both for a person with none AND for a request the backend could not tie to anyone yet (the
 * moment between sign-in and the Convex token landing), so an empty list counts only once
 * `users:getCurrentUser` names the person. `undefined` = not answered yet.
 */
export function membershipFrom(input: {
	households: readonly unknown[] | undefined
	user: { id: string } | null | undefined
}): Membership {
	if (input.households === undefined) return "unknown"
	if (input.households.length > 0) return "present"
	return input.user ? "none" : "unknown"
}

/** The last membership the backend confirmed for one account. */
export type ConfirmedMembership = { account: string; membership: "present" | "none" }

/**
 * A failed read keeps the answer last confirmed for the same account (as native does), so a person
 * on the no-household screen is not sent into household screens that cannot work. Without a failure,
 * or for another account, the fresh answer stands.
 */
export function heldMembership(
	fresh: Membership,
	failed: boolean,
	account: string | null,
	last: ConfirmedMembership | null,
): Membership {
	if (fresh !== "unknown" || !failed || !account || last?.account !== account) return fresh
	return last.membership
}

/**
 * `agent/onboarding:getState`: a first session (no meal, no chat message) with no onboarding
 * answers yet still needs onboarding. Any structured turn, Skip included, writes both an answer
 * and a chat message, so a person who skipped is never sent back.
 */
export function onboardingFrom(
	state: { isFirstSession: boolean; answered: boolean } | undefined,
): OnboardingNeed {
	if (!state) return "unknown"
	return state.isFirstSession && !state.answered ? "needed" : "done"
}
