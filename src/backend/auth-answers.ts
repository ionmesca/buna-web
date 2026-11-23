// What a sign-in call's error means to the person: a better-auth `{ error }` → an answer with copy.
// Shared by the real seam and the fake adapter, so both say the same thing.

export type AuthAnswer = { ok: true } | { ok: false; code: string; message: string }

export const AUTH_COPY = {
	wrongCredentials: "That email and password don't match.",
	tooMany: "Too many tries. Wait a minute and try again.",
	unreachable: "We couldn't reach Buna. Check your connection and try again.",
	generic: "Signing in didn't work, so try again in a minute.",
	unfinished: "That sign-in didn't finish. Try again.",
	invalidEmail: "Enter a valid email address.",
	tooManyCodes: "That's a lot of codes. Wait a few minutes, then send another.",
	codesUnavailable: "Email codes aren't on right now. Use Google or Apple instead.",
	wrongCode: "That code isn't right. Check it and try again.",
	expiredCode: "That code has expired. Send a new one.",
	spentCode: "Too many tries with that code. Send a new one.",
} as const

type AuthError = { code?: string; status?: number; message?: string } | null | undefined

const no = (code: string, message: string): AuthAnswer => ({ ok: false, code, message })

/** Email and password, the provider redirect and One Tap. */
export function authAnswerFrom(result: { error?: AuthError }): AuthAnswer {
	const error = result.error
	if (!error) return { ok: true }
	if (error.code === "INVALID_EMAIL_OR_PASSWORD" || error.status === 401)
		return no("wrong_credentials", AUTH_COPY.wrongCredentials)
	if (error.status === 429) return no("rate_limited", AUTH_COPY.tooMany)
	if (!error.status) return no("unreachable", AUTH_COPY.unreachable)
	return no("auth_failed", AUTH_COPY.generic)
}

/** Asking for a sign-in code by email. */
export function sendCodeAnswerFrom(result: { error?: AuthError }): AuthAnswer {
	const error = result.error
	if (!error) return { ok: true }
	if (error.status === 429) return no("rate_limited", AUTH_COPY.tooManyCodes)
	if (error.status === 404) return no("codes_unavailable", AUTH_COPY.codesUnavailable)
	if (error.status === 400 && /email/i.test(`${error.code} ${error.message}`))
		return no("invalid_email", AUTH_COPY.invalidEmail)
	return authAnswerFrom(result)
}

/** Signing in with the code from that email. */
export function codeAnswerFrom(result: { error?: AuthError }): AuthAnswer {
	const error = result.error
	if (!error) return { ok: true }
	if (error.code === "OTP_EXPIRED") return no("code_expired", AUTH_COPY.expiredCode)
	if (error.code === "TOO_MANY_ATTEMPTS" || error.status === 403)
		return no("code_spent", AUTH_COPY.spentCode)
	if (error.code === "INVALID_OTP" || error.status === 400 || error.status === 401)
		return no("wrong_code", AUTH_COPY.wrongCode)
	return authAnswerFrom(result)
}
