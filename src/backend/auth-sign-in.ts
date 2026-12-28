// Every way to sign in: email and password, Google or Apple, an emailed code (Better Auth email
// OTP) and Google One Tap, and what a code's errors mean to the person. Loaded on first use from
// auth.ts, so a signed-in first screen carries none of it; the fake adapter shares the copy.

import { type AuthAnswer, type AuthError, authAnswerFrom, no } from "./auth-answers"
import type { BetterAuthClient } from "./auth-client"
import type { SignInWays } from "./auth-port"
import { markSocialStart, takeSocialStart } from "./auth-social-start"

export const CODE_COPY = {
	invalidEmail: "Enter a valid email address.",
	tooManyCodes: "That's a lot of codes. Wait a few minutes, then send another.",
	codesUnavailable: "Email codes aren't on right now. Use Google or Apple instead.",
	wrongCode: "That code isn't right. Check it and try again.",
	expiredCode: "That code has expired. Send a new one.",
	spentCode: "Too many tries with that code. Send a new one.",
} as const

/** Asking for a sign-in code by email. */
export function sendCodeAnswerFrom(result: { error?: AuthError }): AuthAnswer {
	const error = result.error
	if (!error) return { ok: true }
	if (error.status === 429) return no("rate_limited", CODE_COPY.tooManyCodes)
	if (error.status === 404) return no("codes_unavailable", CODE_COPY.codesUnavailable)
	if (error.status === 400 && /email/i.test(`${error.code} ${error.message}`))
		return no("invalid_email", CODE_COPY.invalidEmail)
	return authAnswerFrom(result)
}

/** Signing in with the code from that email. */
export function codeAnswerFrom(result: { error?: AuthError }): AuthAnswer {
	const error = result.error
	if (!error) return { ok: true }
	if (error.code === "OTP_EXPIRED") return no("code_expired", CODE_COPY.expiredCode)
	if (error.code === "TOO_MANY_ATTEMPTS" || error.status === 403)
		return no("code_spent", CODE_COPY.spentCode)
	if (error.code === "INVALID_OTP" || error.status === 400 || error.status === 401)
		return no("wrong_code", CODE_COPY.wrongCode)
	return authAnswerFrom(result)
}

const unreachable = () => authAnswerFrom({ error: { status: 0 } })

/**
 * The port's sign-in methods. A code or One Tap succeeds through a route that sets a session; the
 * session is read again here, so a caller sees it at once.
 */
export function signInWays(
	authClient: BetterAuthClient,
	signedIn: (answer: AuthAnswer) => AuthAnswer,
): SignInWays {
	const post = async (
		path: string,
		body: Record<string, string>,
		answer: typeof authAnswerFrom,
	) => {
		try {
			return answer(await authClient.$fetch(path, { method: "POST", body }))
		} catch {
			return unreachable()
		}
	}
	const thenSignedIn = async (answer: AuthAnswer) => {
		if (answer.ok) await authClient.$store.atoms.session?.get().refetch()
		return signedIn(answer)
	}
	return {
		async signInEmail(input) {
			try {
				return signedIn(authAnswerFrom(await authClient.signIn.email(input)))
			} catch {
				return unreachable()
			}
		},
		async signInSocial({ provider, next, chooseAccount }) {
			// Return to the public gate while the auth seam exchanges the one-time token.
			// Only then does SignInScreen follow the sanitised next path.
			const callback = new URL("/sign-in", window.location.origin)
			callback.searchParams.set("next", next)
			const errorCallback = new URL(callback)
			errorCallback.searchParams.set("authError", "1")
			if (chooseAccount) errorCallback.searchParams.set("switchAccount", "1")
			// Marked before the redirect, so only this tab's return is taken (auth-social-start.ts).
			markSocialStart()
			try {
				const answer = authAnswerFrom(
					await authClient.signIn.social({
						provider,
						callbackURL: callback.href,
						newUserCallbackURL: callback.href,
						errorCallbackURL: errorCallback.href,
						// Without this Google signs the same person straight back in.
						...(chooseAccount && provider === "google"
							? { additionalParams: { prompt: "select_account" } }
							: {}),
					}),
				)
				if (!answer.ok) takeSocialStart()
				return answer
			} catch {
				takeSocialStart()
				return unreachable()
			}
		},
		sendSignInCode: ({ email }) =>
			post("/email-otp/send-verification-otp", { email, type: "sign-in" }, sendCodeAnswerFrom),
		signInWithCode: async ({ email, code }) =>
			thenSignedIn(await post("/sign-in/email-otp", { email, otp: code }, codeAnswerFrom)),
		signInWithGoogleToken: async ({ idToken }) =>
			thenSignedIn(await post("/one-tap/callback", { idToken }, authAnswerFrom)),
	}
}
