// Session's actions (metadata; handlers load on first use). None is offered to a browser agent
// (`agent: false`): they make accounts, hold passwords or change who is signed in. Each is a form's
// own submit or a single plain tap, so `confirm` is "none" and the form shows its own result;
// claim and join reuse one attempt id per form, which is what makes a retry safe ("key").
import { defineAction } from "@/actions"
import {
	acceptInviteInput,
	claimOwnerInput,
	joinHouseholdInput,
	sendSignInCodeInput,
	signInGoogleOneTapInput,
	signInInput,
	signInSocialInput,
	signInWithCodeInput,
	signOutInput,
	startFreshHouseholdInput,
} from "./inputs"

export const claimOwner = defineAction({
	name: "claim_owner",
	title: "Claim this Buna",
	description:
		"Use when the person opened this install's one-time claim link and wants to become its owner. Makes their account, then signs them in.",
	phase: "ui",
	input: claimOwnerInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "key",
	agent: false,
	load: () => import("./handlers/claim-owner"),
})

export const signIn = defineAction({
	name: "sign_in",
	title: "Sign in",
	description: "Use when the person wants to sign in to this Buna with their email and password.",
	phase: "ui",
	input: signInInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => import("./handlers/sign-in"),
})

export const signInSocial = defineAction({
	name: "sign_in_social",
	title: "Continue with a sign-in provider",
	description:
		"Use when the person chooses Apple or Google to sign in to hosted Buna, keeping their destination or invite.",
	phase: "ui",
	input: signInSocialInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => import("./handlers/sign-in-social"),
})

export const sendSignInCode = defineAction({
	name: "send_sign_in_code",
	title: "Email me a sign-in code",
	description:
		"Use when the person wants to sign in to hosted Buna with a six-digit code sent to their email instead of a password.",
	phase: "ui",
	input: sendSignInCodeInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => import("./handlers/send-sign-in-code"),
})

export const signInWithCode = defineAction({
	name: "sign_in_with_code",
	title: "Sign in with a code",
	description:
		"Use when the person typed the six-digit code from their sign-in email. Signs them in, making their account if it is their first time.",
	phase: "ui",
	input: signInWithCodeInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => import("./handlers/sign-in-with-code"),
})

export const signInGoogleOneTap = defineAction({
	name: "sign_in_google_one_tap",
	title: "Continue with one tap",
	description:
		"Use when the person chose their account in Google's One Tap prompt. Signs them in with the token Google gave the page.",
	phase: "ui",
	input: signInGoogleOneTapInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => import("./handlers/sign-in-google-one-tap"),
})

export const signOut = defineAction({
	name: "sign_out",
	title: "Sign out",
	description:
		"Use when the person wants to sign out of this Buna on this device. Nothing is deleted; they sign back in.",
	phase: "ui",
	input: signOutInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => import("./handlers/sign-out"),
})

export const joinHousehold = defineAction({
	name: "join_household",
	title: "Join a household",
	description:
		"Use when a person without an account here opened an invite link: makes their account, joins the household that invited them and no other, then signs them in.",
	phase: "ui",
	input: joinHouseholdInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "key",
	agent: false,
	load: () => import("./handlers/join-household"),
})

export const acceptInvite = defineAction({
	name: "accept_invite",
	title: "Accept an invite",
	description:
		"Use when a signed-in person opened an invite link and wants to join that household. Joining twice is joining once.",
	phase: "ui",
	input: acceptInviteInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => import("./handlers/accept-invite"),
})

export const startFreshHousehold = defineAction({
	name: "start_fresh_household",
	title: "Start a fresh household",
	description:
		"Use when a signed-in account has no household left (it was deleted) and the person wants a new, empty one.",
	phase: "ui",
	input: startFreshHouseholdInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => import("./handlers/start-fresh-household"),
})
