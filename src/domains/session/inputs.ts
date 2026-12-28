// Session action inputs (Zod, strict). Structural limits only (required, the backend's maximum
// lengths); what a person typed is checked with `checkSignUp` (rules.ts) before a form runs one.
import { z } from "zod/mini"

const email = z
	.string()
	.check(z.minLength(1), z.maxLength(254), z.describe("The account's email address."))
const password = z
	.string()
	.check(z.minLength(1), z.maxLength(128), z.describe("The account's password."))
const name = z
	.string()
	.check(
		z.minLength(1),
		z.maxLength(80),
		z.describe("The person's name, as the household sees it."),
	)
const attemptId = z
	.string()
	.check(
		z.minLength(1),
		z.maxLength(64),
		z.describe("One id per form, reused on every retry, so a resubmit never makes two accounts."),
	)

export const claimOwnerInput = z.strictObject({
	token: z
		.string()
		.check(
			z.minLength(1),
			z.maxLength(256),
			z.describe("The token from this install's one-time claim link."),
		),
	name,
	email,
	password,
	attemptId,
})

export const signInInput = z.strictObject({ email, password })

export const signInSocialInput = z.strictObject({
	provider: z
		.enum(["apple", "google"])
		.check(z.describe("The sign-in provider chosen by the person.")),
	next: z.optional(z.string()).check(z.describe("The app path to return to after signing in.")),
	chooseAccount: z
		.optional(z.boolean())
		.check(z.describe("Have Google ask which account, for someone who just left one.")),
})

export const sendSignInCodeInput = z.strictObject({ email })

export const signInWithCodeInput = z.strictObject({
	email,
	code: z.string().check(z.regex(/^\d{6}$/), z.describe("The emailed six-digit code.")),
})

export const signInGoogleOneTapInput = z.strictObject({
	idToken: z
		.string()
		.check(z.minLength(1), z.maxLength(4096), z.describe("Google's One Tap ID token.")),
})

export const signOutInput = z.strictObject({})

export const joinHouseholdInput = z.strictObject({
	inviteToken: z
		.string()
		.check(z.minLength(1), z.maxLength(256), z.describe("The token from the invite link.")),
	name,
	email,
	password,
	attemptId,
})

export const acceptInviteInput = z.strictObject({
	token: z
		.string()
		.check(z.minLength(1), z.maxLength(256), z.describe("The token from the invite link.")),
})

export const startFreshHouseholdInput = z.strictObject({})

const text = (what: string) => z.string().check(z.minLength(1), z.describe(what))

/** The app's own request, passed back as it came (app-request.ts). */
const appRequest = {
	clientId: text("The app's client id."),
	redirectUri: text("Where the app asked to have the answer sent."),
	responseType: text("The OAuth response type the app asked for."),
	codeChallenge: text("The app's PKCE challenge."),
	codeChallengeMethod: text("How the challenge was made."),
	resource: z.string().check(z.describe("The Buna address the app wants to use.")),
	scope: z.optional(z.string()).check(z.describe("Everything the app asked for.")),
	state: z
		.optional(z.string())
		.check(z.describe("The app's own value, sent back with the answer.")),
}
const householdId = text("The household the app or tool may use.")
const tokenClass = z
	.enum(["full", "readonly"])
	.check(z.describe("Whether it may change things or only look."))

export const allowAppInput = z.strictObject({
	...appRequest,
	householdId,
	tokenClass,
	selectedScopes: z
		.array(z.string())
		.check(z.describe("What the person allows, out of what the app asked for.")),
})

export const denyAppInput = z.strictObject(appRequest)

const userCode = z
	.string()
	.check(z.regex(/^[A-Z0-9]{6}$/), z.describe("The six characters shown in the terminal."))

export const approveDeviceInput = z.strictObject({
	userCode,
	householdId,
	tokenLabel: text("The name it gets in Settings, under Agents."),
	tokenClass,
})

export const denyDeviceInput = z.strictObject({ userCode })
