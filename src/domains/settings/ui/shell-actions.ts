// Actions Settings runs by name but does not own: the shell's device preferences (P1) and sign out
// (S1). One place, so a rename upstream is a one-line change here.
import { keyCaps } from "@/lib/keys"

export const SET_THEME = "set_theme"
export const SET_SINGLE_LETTERS = "set_single_letter_shortcuts"
export const SHOW_SHORTCUTS = "show_shortcuts"
export const SIGN_OUT = "sign_out"

/** "⌘ K" on Apple keyboards, "Ctrl K" elsewhere: the same platform test the Shortcuts sheet and
 *  the palette use (src/lib/keys.ts), so one screen never shows both. */
export function commandKey(): string {
	return keyCaps("mod+k").join(" ")
}
