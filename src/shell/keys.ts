// Shortcut keys as they read on screen live in src/lib/keys.ts (one platform test for every
// surface); the shell adds how the palette groups actions.
import type { PaletteItem } from "@/actions"

export { isApple, keyCaps } from "@/lib/keys"

/** Phases as the palette groups them. */
export const PHASE_GROUP: Record<string, string> = {
	ui: "Actions",
	orient: "Go to",
	plan: "Plan",
	shop: "Shopping",
	cook: "Cooking",
	review: "Review",
}

/** Go to first, so Enter on an empty query moves somewhere; the screen-less actions come last. */
export const PHASE_ORDER = ["orient", "plan", "shop", "cook", "review", "ui"]

/** Account-wide actions sit at the end of their group, never where Enter lands by default. */
export const PALETTE_LAST: ReadonlySet<string> = new Set(["sign_out", "start_fresh_household"])

/** The palette's groups in order, each in registry order with the account actions last. */
export function paletteGroups(items: readonly PaletteItem[]) {
	const late = (item: PaletteItem) => (PALETTE_LAST.has(item.name) ? 1 : 0)
	return PHASE_ORDER.map((phase) => ({
		phase,
		heading: PHASE_GROUP[phase] ?? phase,
		items: items.filter((item) => item.phase === phase).sort((a, b) => late(a) - late(b)),
	})).filter((group) => group.items.length > 0)
}
