// How a shortcut key reads on screen: ⌘ on Apple keyboards, Ctrl elsewhere; letters in capitals.
// The one platform test, so the Shortcuts sheet, the palette and Settings never disagree (F45).

type NavigatorWithData = Navigator & { userAgentData?: { platform?: string } }

export function isApple(): boolean {
	if (typeof navigator === "undefined") return false
	const nav = navigator as NavigatorWithData
	const platform = nav.platform || nav.userAgentData?.platform || nav.userAgent
	return /mac|iphone|ipad/i.test(platform)
}

/** "mod+k" → ["⌘", "K"] (or ["Ctrl", "K"]); "p" → ["P"]; "?" → ["?"]. */
export function keyCaps(key: string, apple = isApple()): string[] {
	const [mod, rest] = key.startsWith("mod+") ? [true, key.slice(4)] : [false, key]
	const cap = rest.length === 1 ? rest.toUpperCase() : rest
	return mod ? [apple ? "⌘" : "Ctrl", cap] : [cap]
}

/** "mod+k" as `aria-keyshortcuts` spells it: "Meta+K" on Apple keyboards, "Control+K" elsewhere. */
export function ariaKeys(key: string, apple = isApple()): string {
	const rest = key.startsWith("mod+") ? key.slice(4) : key
	const cap = rest.length === 1 ? rest.toUpperCase() : rest
	return key.startsWith("mod+") ? `${apple ? "Meta" : "Control"}+${cap}` : cap
}

/** The caps an `aria-keyshortcuts` value reads as on screen: "Meta+K" → "⌘K", "Control+K" → "Ctrl K". */
export const keysOnScreen = (keys: string) =>
	keys.replace(/^Meta\+/, "⌘").replace(/^Control\+/, "Ctrl ")
