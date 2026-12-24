// The way in someone used last on this browser, so the sign-in screen can mark it "Last used". A
// hint only, kept on the device: it names a method, never an account, and a missing or blocked
// storage just shows no hint. Same key and values as heybuna.com. Signing out here is remembered
// too, so Google One Tap never signs someone straight back in after they chose to leave.

export type SignInMethod = "google" | "apple" | "email"

const KEY = "buna.lastSignInMethod"
const SIGNED_OUT = "buna.signedOut"
const METHODS: readonly SignInMethod[] = ["google", "apple", "email"]

export function readLastSignInMethod(): SignInMethod | null {
	try {
		const value = window.localStorage.getItem(KEY)
		return METHODS.includes(value as SignInMethod) ? (value as SignInMethod) : null
	} catch {
		return null
	}
}

export function rememberSignInMethod(method: SignInMethod): void {
	try {
		window.localStorage.setItem(KEY, method)
	} catch {}
}

/** Someone is signed in again here, so One Tap may sign them back in next time. */
export function forgetSignOut(): void {
	try {
		window.localStorage.removeItem(SIGNED_OUT)
	} catch {}
}

/** Google was the way in last, and nobody signed out on this browser since. */
export function returningWithGoogle(): boolean {
	try {
		return readLastSignInMethod() === "google" && window.localStorage.getItem(SIGNED_OUT) === null
	} catch {
		return false
	}
}

export function rememberSignOut(): void {
	try {
		window.localStorage.setItem(SIGNED_OUT, "1")
	} catch {}
}
