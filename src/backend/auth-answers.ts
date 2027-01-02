// What a sign-in call's error means to the person: a better-auth `{ error }` → an answer with copy.
// Shared by the real seam and the fake adapter, so both say the same thing.

export type AuthAnswer = { ok: true } | { ok: false; code: string; message: string }

export const AUTH_COPY = {
	wrongCredentials: "That email and password don't match.",
	tooMany: "Too many tries. Wait a minute and try again.",
	unreachable: "We couldn't reach Buna. Check your connection and try again.",
	generic: "Signing in didn't work, so try again in a minute.",
	unfinished: "That sign-in didn't finish. Try again.",
} as const

export type AuthError = { code?: string; status?: number; message?: string } | null | undefined

export const no = (code: string, message: string): AuthAnswer => ({ ok: false, code, message })

/** Email and password, the provider redirect and One Tap (codes: auth-sign-in.ts). */
export function authAnswerFrom(result: { error?: AuthError }): AuthAnswer {
	const error = result.error
	if (!error) return { ok: true }
	if (error.code === "INVALID_EMAIL_OR_PASSWORD" || error.status === 401)
		return no("wrong_credentials", AUTH_COPY.wrongCredentials)
	if (error.status === 429) return no("rate_limited", AUTH_COPY.tooMany)
	if (!error.status) return no("unreachable", AUTH_COPY.unreachable)
	globalThis.bunaTrouble?.("said", null, "code-auth_failed")
	return no("auth_failed", AUTH_COPY.generic)
}
