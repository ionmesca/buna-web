// Pure rules of the claim, join and sign-up forms: the sign-up checks (the backend's limits, so a form
// never sends what selfHost.ts would refuse) and the copy for every claim and invite refusal. The
// backend's own messages are a fallback only: this module owns what a person reads. Apart from
// rules.ts, which every first paint loads.
const GENERIC_COPY = "Something failed on our side, so try again in a minute."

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
