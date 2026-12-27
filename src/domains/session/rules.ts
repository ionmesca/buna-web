// Session's pure rules (no React, no backend): the gate that decides what a person may see, the
// `next` sanitiser for sign-in, the sign-up checks (the backend's limits, so a form never sends
// what selfHost.ts would refuse) and the copy for every claim and invite refusal. The backend's
// own messages are a fallback only: this module owns what a person reads.

export const SIGN_IN_PATH = "/sign-in"
/** Where a household that has done nothing yet starts (S2 owns the steps). */
export const ONBOARDING_ENTRY = "/onboarding/welcome"
export const GENERIC_COPY = "Something failed on our side, so try again in a minute."

// ---------------------------------------------------------------------------
// The gate
// ---------------------------------------------------------------------------

/** Open to anyone: the session pages, the self-host Setup page and a shared Shopping list. */
const PUBLIC_PATHS = [
	/^\/sign-in\/?$/,
	/^\/claim\/?$/,
	/^\/join\/?$/,
	/^\/setup\/?$/,
	/^\/shopping\/[^/]+\/?$/,
]
/** Reachable with no household: the way to deleting the account. */
const NO_HOUSEHOLD_PATHS = [/^\/settings\/account\/?$/]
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

// ---------------------------------------------------------------------------
// Where sign-in returns
// ---------------------------------------------------------------------------

const MAX_NEXT = 2048
const PROBE_ORIGIN = "https://next.invalid"

/** A same-origin app path from `?next=`, or "/". Never another origin, never sign-in itself. */
export function safeNext(raw: unknown): string {
	if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_NEXT) return "/"
	if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "/"
	// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what it refuses
	if (/[\u0000-\u001f\u007f]/.test(raw)) return "/"
	let url: URL
	try {
		url = new URL(raw, PROBE_ORIGIN)
	} catch {
		return "/"
	}
	if (url.origin !== PROBE_ORIGIN) return "/"
	if (url.pathname === SIGN_IN_PATH || url.pathname.startsWith(`${SIGN_IN_PATH}/`)) return "/"
	return `${url.pathname}${url.search}${url.hash}`
}

// ---------------------------------------------------------------------------
// Sign-up checks (selfHost.ts validateSignUpInput, same limits)
// ---------------------------------------------------------------------------

/** Same deliberately loose shape as the backend: one @, a dotted domain, no spaces. */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/
const MAX_NAME = 80
const MAX_EMAIL = 254
export const MIN_PASSWORD = 8
const MAX_PASSWORD = 128

export type SignUpField = "name" | "email" | "password"
export interface SignUp {
	name: string
	email: string
	password: string
}

export type SignUpCheck =
	| { ok: true; value: SignUp }
	| { ok: false; errors: Partial<Record<SignUpField, string>> }

export function checkSignUp(input: SignUp): SignUpCheck {
	const name = input.name.trim()
	const email = input.email.trim().toLowerCase()
	const errors: Partial<Record<SignUpField, string>> = {}
	if (!name) errors.name = "Enter your name."
	else if (name.length > MAX_NAME) errors.name = `Use at most ${MAX_NAME} characters.`
	if (!EMAIL_SHAPE.test(email) || email.length > MAX_EMAIL)
		errors.email = "Enter a valid email address."
	if (input.password.length < MIN_PASSWORD)
		errors.password = `Use at least ${MIN_PASSWORD} characters.`
	else if (input.password.length > MAX_PASSWORD)
		errors.password = `Use at most ${MAX_PASSWORD} characters.`
	if (Object.keys(errors).length > 0) return { ok: false, errors }
	return { ok: true, value: { name, email, password: input.password } }
}

// ---------------------------------------------------------------------------
// Refusal copy
// ---------------------------------------------------------------------------

export interface Refusal {
	message: string
	/** The field the message belongs beside; absent = the whole form. */
	field?: SignUpField
	/** Offer "Sign in" next to the message. */
	signIn?: true
}

const CLAIM_COPY: Record<string, Refusal> = {
	claim_invalid: {
		message: "This claim link doesn't work. It may be copied wrong, or a newer link replaced it.",
	},
	claim_expired: {
		message: "This claim link has expired. Claim links last 24 hours, so make a new one.",
	},
	claim_taken: { message: "This Buna was just claimed. If that was you, sign in.", signIn: true },
	claim_in_progress: {
		message: "Someone is claiming this Buna right now. Try again in a couple of minutes.",
	},
	claim_rate_limited: { message: "Too many tries with this link. Wait an hour, then try again." },
	claim_email_in_use: {
		message: "An account with this email already exists here. Sign in instead.",
		field: "email",
		signIn: true,
	},
	signup_incomplete: { message: "We couldn't finish making your account. Try again in a minute." },
}

const INVITE_COPY: Record<string, Refusal> = {
	password_invites_disabled: { message: "Sign in to accept this invite.", signIn: true },
	invite_invalid: { message: "This invite link doesn't work. Ask for a new one." },
	invite_expired: { message: "This invite has expired. Ask for a new one." },
	invite_revoked: { message: "This invite was withdrawn. Ask for a new one." },
	invite_used: { message: "This invite has already been used. Sign in instead.", signIn: true },
	invite_email_mismatch: {
		message: "This invite was sent to a different email address.",
		field: "email",
	},
	invite_rate_limited: {
		message: "Too many tries with this invite. Wait an hour, then try again.",
	},
	invite_in_progress: {
		message: "Someone is using this invite right now. Try again in a couple of minutes.",
	},
	account_made_invite_unavailable: {
		message:
			"Your account is ready, but this invite can no longer be used. Sign in and ask for a new one.",
		signIn: true,
	},
	email_in_use: {
		message: "An account with this email already exists. Sign in, then open the invite again.",
		field: "email",
		signIn: true,
	},
	signup_incomplete: { message: "We couldn't finish making your account. Try again in a minute." },
}

/** A backend `invalid_input` message names its field; it is short copy, shown as is. */
function invalidInput(serverMessage: string): Refusal {
	const text = serverMessage.trim()
	if (!text || text.length > 120) return { message: "Check your name, email and password." }
	const lower = text.toLowerCase()
	const field: SignUpField | undefined = lower.includes("email")
		? "email"
		: lower.includes("password")
			? "password"
			: lower.includes("name")
				? "name"
				: undefined
	return field ? { message: text, field } : { message: text }
}

function refusal(table: Record<string, Refusal>, code: string, serverMessage: string): Refusal {
	if (code === "invalid_input") return invalidInput(serverMessage)
	return table[code] ?? { message: GENERIC_COPY }
}

/** What the claim form says for a `selfHost:claimOwner` refusal code. */
export const claimRefusal = (code: string, serverMessage: string): Refusal =>
	refusal(CLAIM_COPY, code, serverMessage)

/** What the join form says for a `selfHost:acceptInviteWithPassword` refusal code. */
export const inviteRefusal = (code: string, serverMessage: string): Refusal =>
	refusal(INVITE_COPY, code, serverMessage)

/**
 * Where a refused claim or join shows its message (already worded by the action): beside the field
 * it names, or over the whole form, and whether "Sign in" goes with it.
 */
export function placeRefusal(kind: "claim" | "invite", code: string, message: string): Refusal {
	const known =
		code === "invalid_input"
			? invalidInput(message)
			: (kind === "claim" ? CLAIM_COPY : INVITE_COPY)[code]
	return {
		message,
		...(known?.field ? { field: known.field } : {}),
		...(known?.signIn ? { signIn: true as const } : {}),
	}
}

/** Why an invite can't be used any more, by its status; null while it is pending. */
export function closedInvite(
	status: "pending" | "accepted" | "expired" | "revoked",
): Refusal | null {
	if (status === "pending") return null
	const code = { accepted: "invite_used", expired: "invite_expired", revoked: "invite_revoked" }[
		status
	]
	return INVITE_COPY[code] ?? null
}
