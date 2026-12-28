/**
 * Session: sign-in, owner claim, invites, letting an app or a device in, sign-out, the
 * zero-household recovery and the gate.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S1. Words: CONTEXT.md.
 */
import {
	acceptInvite,
	claimOwner,
	joinHousehold,
	sendSignInCode,
	signIn,
	signInGoogleOneTap,
	signInSocial,
	signInWithCode,
	signOut,
	startFreshHousehold,
} from "./actions"
import { allowApp, approveDevice, denyApp, denyDevice } from "./approval-actions"

/** Every Session action, for the catalogue (src/app/catalog.ts). */
export const sessionActions = [
	claimOwner,
	signIn,
	signInSocial,
	sendSignInCode,
	signInWithCode,
	signInGoogleOneTap,
	signOut,
	joinHousehold,
	acceptInvite,
	startFreshHousehold,
	allowApp,
	denyApp,
	approveDevice,
	denyDevice,
] as const

export { linkAuth } from "./auth-link"
export * as sessionRouting from "./route-guard"
export { membershipFrom, ONBOARDING_ENTRY, SIGN_IN_PATH, safeNext } from "./rules"
export * as sessionScreens from "./screens"
export { SessionGate, useGo } from "./ui/SessionGate"
