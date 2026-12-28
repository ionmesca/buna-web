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

/** The rooms lead Go to, in the sidebar's order, so Enter at rest opens a room. */
export const PALETTE_FIRST = [
	"go_plan",
	"go_shopping",
	"go_library",
	"open_activity",
	"go_settings",
]

/** Account-wide actions sit at the end of their group, never where Enter lands by default. */
export const PALETTE_LAST: ReadonlySet<string> = new Set(["sign_out", "start_fresh_household"])

function rank(item: PaletteItem): number {
	const room = PALETTE_FIRST.indexOf(item.name)
	if (room >= 0) return room - PALETTE_FIRST.length
	return PALETTE_LAST.has(item.name) ? 1 : 0
}

/** The palette's groups in order, each in registry order with the rooms first and the account
 *  actions last (the sort is stable). */
export function paletteGroups(items: readonly PaletteItem[]) {
	return PHASE_ORDER.map((phase) => ({
		phase,
		heading: PHASE_GROUP[phase] ?? phase,
		items: items.filter((item) => item.phase === phase).sort((a, b) => rank(a) - rank(b)),
	})).filter((group) => group.items.length > 0)
}
