// Shopping's reads: the active list as lines, the pantry, what the pantry kept off the list, the
// Share link and the public shared list. Each read parses the wire at the edge and maps it into
// the domain's own types (rules.ts), so screens never see a backend row.
import { api, type Loadable, querySpec, remembered, useBackendQuery } from "@/backend"
import { type PantryItem, pantryExclusionsSchema, pantryListSchema } from "@/backend/schemas/pantry"
import { shareCredentialSchema, sharedListSchema } from "@/backend/schemas/shared-list"
import { type ActiveList, activeListSchema, type ShoppingItem } from "@/backend/schemas/shopping"
import type { Confidence } from "./pantry/rules"
import {
	type Aisle,
	aisleOf,
	displayName,
	type Grocery,
	type GrocerySource,
	type Grouping,
} from "./rules"

export interface GroceryList {
	/** Undefined until the household has an open list (adding starts one). */
	listId?: string
	lines: Grocery[]
	/** The grouping kept on the list (`layoutConfig.groupBy`); aisle unless it says recipe. */
	grouping: Grouping
	/** When the backend's resync first failed (epoch ms); undefined while the list is current. */
	staleSince?: number
}

function sourceOf(raw: NonNullable<ShoppingItem["sources"]>[number]): GrocerySource {
	const origin = raw.origin
	// A recipe origin needs both an id and a title to head its own section; otherwise it is "you".
	return {
		origin:
			origin?.kind === "recipe" && origin.recipeId && origin.recipeTitle
				? { kind: "recipe", id: origin.recipeId, title: origin.recipeTitle }
				: { kind: "you" },
		itemId: raw.itemId,
		amount: raw.amount,
		unit: raw.unit,
	}
}

export function toGrocery(item: ShoppingItem): Grocery {
	return {
		id: item._id,
		name: displayName(item),
		amount: item.amount,
		unit: item.unit,
		amounts: item.amounts?.map(({ amount, unit }) => ({ value: amount, unit })),
		aisle: aisleOf(item.category),
		meals: (item.recipeSources ?? []).flatMap((source) =>
			source.recipeTitle ? [source.recipeTitle] : [],
		),
		sources: item.sources?.map(sourceOf),
		imageUrl: item.ingredientVisual?.imageUrl ?? item.imageUrl,
		checked: item.checked,
		version: item.version,
	}
}

export function toGroceryList(active: ActiveList): GroceryList {
	if (!active) return { lines: [], grouping: "aisle" }
	return {
		listId: active.list._id,
		lines: active.items.map(toGrocery),
		grouping: active.list.layoutConfig?.groupBy === "recipe" ? "recipe" : "aisle",
		staleSince: active.list.syncStaleSince,
	}
}

const listSpec = remembered(
	querySpec(api.shoppingLists.getActiveListByHousehold, {}, (raw) =>
		toGroceryList(activeListSchema.parse(raw)),
	),
)

/** The household's active Shopping list, live. */
export function useGroceries(): Loadable<GroceryList> {
	return useBackendQuery(listSpec)
}

export interface PantryEntry {
	id: string
	name: string
	aisle: Aisle
	confidence: Confidence
	imageUrl?: string
	version: number
}

export const toPantryEntry = (item: PantryItem): PantryEntry => ({
	id: item._id,
	name: displayName(item),
	aisle: aisleOf(item.category),
	confidence: item.confidence,
	imageUrl: item.ingredientVisual?.imageUrl ?? item.imageUrl,
	version: item.version,
})

const pantrySpec = remembered(
	querySpec(api.pantryItems.listItems, {}, (raw) =>
		pantryListSchema.parse(raw).items.map(toPantryEntry),
	),
)

/** What the household keeps on hand, live. */
export function usePantry(): Loadable<PantryEntry[]> {
	return useBackendQuery(pantrySpec)
}

export interface Exclusion {
	/** Opaque row identity; never a mutation target. */
	id: string
	name: string
	/** The pantry row the "I'm out" tap names. */
	pantryItemId: string
	/** The staple's photo, when the backend has one. */
	imageUrl?: string
	/** Its aisle: the glyph that stands in for a missing photo. */
	category?: string
}

const exclusionsSpec = remembered(
	querySpec(api.mealShoppingSync.pantryExclusions, {}, (raw) => pantryExclusionsSchema.parse(raw)),
)

/**
 * Staples the planned meals leaned on, so the list left them off. Never load-bearing: loading,
 * a failure or an unexpected shape all read as "nothing to say", so the panel is simply absent.
 */
export function usePantryExclusions(): Exclusion[] {
	const state = useBackendQuery(exclusionsSpec)
	return state.status === "ready" ? state.data : NONE
}
const NONE: Exclusion[] = []

// Not remembered: whoever holds the token can read the list.
const shareSpec = querySpec(api.shoppingLists.getActiveListShareCredential, {}, (raw) =>
	shareCredentialSchema.parse(raw),
)

/** A list's public link: null when it has none, undefined while that is not known yet. */
export function useShareLink(origin: string): string | null | undefined {
	const state = useBackendQuery(shareSpec)
	if (state.status === "loading") return undefined
	if (state.status !== "ready" || !state.data) return null
	return `${origin}/shopping/${encodeURIComponent(state.data.shareToken)}`
}

export interface SharedList {
	householdName?: string
	lines: Grocery[]
	grouping: Grouping
}

/** The public list behind a share link; null when the link leads nowhere. */
export function useSharedList(shareToken: string): Loadable<SharedList | null> {
	return useBackendQuery(
		querySpec(api.shoppingLists.getByShareToken, { shareToken }, (raw) => {
			const shared = sharedListSchema.parse(raw)
			if (!shared) return null
			return {
				householdName: shared.household?.name,
				lines: shared.items.map(toGrocery),
				grouping: shared.list.layoutConfig?.groupBy === "recipe" ? "recipe" : "aisle",
			} satisfies SharedList
		}),
	)
}
