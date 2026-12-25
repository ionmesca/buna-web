// The Shopping URL contract (plan 1.6): /shopping?tab=groceries|pantry&group=aisle|recipe, plus
// ?sheet=add-item|add-pantry for the add drawers the "+" tiles open. Unknown values are dropped,
// never an error: a hand-typed or stale link still opens the list.
import type { Grouping } from "./rules"

export type ShoppingTab = "groceries" | "pantry"
export type ShoppingSheet = "add-item" | "add-pantry"

export interface ShoppingSearch {
	tab?: ShoppingTab
	group?: Grouping
	sheet?: ShoppingSheet
}

const pick = <T extends string>(value: unknown, allowed: readonly T[]): T | undefined =>
	allowed.find((option) => option === value)

/** The route's `validateSearch`: keeps only what the contract names. A dropped value is written as
 *  undefined: the router lays this over the raw search, which would show through a missing key. */
export function parseShoppingSearch(raw: Record<string, unknown>): ShoppingSearch {
	return {
		tab: pick(raw.tab, ["groceries", "pantry"] as const),
		group: pick(raw.group, ["aisle", "recipe"] as const),
		sheet: pick(raw.sheet, ["add-item", "add-pantry"] as const),
	}
}

/**
 * The URL's next search after a Shopping change: the patch applied and checked, every key that is
 * not Shopping's kept as it was (the shell's `?ask=1` must survive a tab switch).
 */
export function patchShoppingSearch(
	current: Record<string, unknown>,
	patch: Partial<ShoppingSearch>,
): ShoppingSearch & Record<string, unknown> {
	const { tab: _tab, group: _group, sheet: _sheet, ...others } = current
	return { ...others, ...parseShoppingSearch({ ...current, ...patch }) }
}
