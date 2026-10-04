// How a shortcut key reads on screen: ⌘ on Apple keyboards, Ctrl elsewhere; letters in capitals.
export const isApple = () =>
	typeof navigator !== "undefined" &&
	/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

/** "mod+k" → ["⌘", "K"] (or ["Ctrl", "K"]); "p" → ["P"]; "?" → ["?"]. */
export function keyCaps(key: string, apple = isApple()): string[] {
	const [mod, rest] = key.startsWith("mod+") ? [true, key.slice(4)] : [false, key]
	const cap = rest.length === 1 ? rest.toUpperCase() : rest
	return mod ? [apple ? "⌘" : "Ctrl", cap] : [cap]
}

/** Phases as the palette groups them. */
export const PHASE_GROUP: Record<string, string> = {
	ui: "Actions",
	orient: "Go to",
	plan: "Plan",
	shop: "Shopping",
	cook: "Cooking",
	review: "Review",
}

export const PHASE_ORDER = ["ui", "orient", "plan", "shop", "cook", "review"]
