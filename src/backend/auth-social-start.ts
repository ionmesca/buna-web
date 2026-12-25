// The tab that started a Google or Apple sign-in, marked so that only its own return is taken.
// sessionStorage belongs to one tab, so a `?ott=` link opened anywhere else (one someone sent) is
// ignored instead of signing this browser into another account. Shared by auth.ts (first load) and
// auth-sign-in.ts (loaded on first use).
const KEY = "buna.socialSignIn"

export function markSocialStart(): void {
	try {
		sessionStorage.setItem(KEY, "1")
	} catch {}
}

/** Whether this tab started a social sign-in before this page load. Spends the mark either way. */
export function takeSocialStart(): boolean {
	try {
		const started = sessionStorage.getItem(KEY) !== null
		sessionStorage.removeItem(KEY)
		return started
	} catch {
		return false
	}
}
