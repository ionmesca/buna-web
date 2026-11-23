// Session action inputs (Zod, strict). Structural limits only (required, the backend's maximum
// lengths); what a person typed is checked with `checkSignUp` (rules.ts) before a form runs one.
import { z } from "zod"

const email = z.string().min(1).max(254).describe("The account's email address.")
const password = z.string().min(1).max(128).describe("The account's password.")
const name = z.string().min(1).max(80).describe("The person's name, as the household sees it.")
const attemptId = z
	.string()
	.min(1)
	.max(64)
	.describe("One id per form, reused on every retry, so a resubmit never makes two accounts.")

export const claimOwnerInput = z
	.object({
		token: z
			.string()
			.min(1)
			.max(256)
			.describe("The token from this install's one-time claim link."),
		name,
		email,
		password,
		attemptId,
	})
	.strict()

export const signInInput = z.object({ email, password }).strict()

export const signInSocialInput = z
	.object({
		provider: z.enum(["apple", "google"]).describe("The sign-in provider chosen by the person."),
		next: z.string().optional().describe("The app path to return to after signing in."),
	})
	.strict()

export const sendSignInCodeInput = z.object({ email }).strict()

export const signInWithCodeInput = z
	.object({
		email,
		code: z
			.string()
			.regex(/^\d{6}$/)
			.describe("The six-digit code from the sign-in email."),
	})
	.strict()

export const signInGoogleOneTapInput = z
	.object({
		idToken: z.string().min(1).max(4096).describe("The ID token Google One Tap handed the page."),
	})
	.strict()

export const signOutInput = z.object({}).strict()

export const joinHouseholdInput = z
	.object({
		inviteToken: z.string().min(1).max(256).describe("The token from the invite link."),
		name,
		email,
		password,
		attemptId,
	})
	.strict()

export const acceptInviteInput = z
	.object({ token: z.string().min(1).max(256).describe("The token from the invite link.") })
	.strict()

export const startFreshHouseholdInput = z.object({}).strict()
