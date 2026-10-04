// Actions Settings runs by name but does not own: the shell's device preferences (P1) and sign out
// (S1). One place, so a rename upstream is a one-line change here.
export const SET_THEME = "set_theme"
export const SET_SINGLE_LETTERS = "set_single_letter_shortcuts"
export const SHOW_SHORTCUTS = "show_shortcuts"
export const SIGN_OUT = "sign_out"

/** "⌘K" on Apple platforms, "Ctrl K" elsewhere. */
export function commandKey(): string {
	const platform =
		typeof navigator === "undefined"
			? ""
			: ((navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
					?.platform ?? navigator.platform)
	return /mac|iphone|ipad/i.test(platform) ? "⌘K" : "Ctrl K"
}
