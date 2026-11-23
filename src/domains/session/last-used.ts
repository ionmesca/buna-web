// The way in someone used last on this browser, so the sign-in screen can mark it "Last used". A
// hint only, kept on the device: it names a method, never an account, and a missing or blocked
// storage just shows no hint. Same key and values as heybuna.com.

export type SignInMethod = "google" | "apple" | "email"

const KEY = "buna.lastSignInMethod"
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
