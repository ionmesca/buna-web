// The one aisle map (native GroceryCategory): the store walk in order, each aisle's word and glyph,
// and the backend's free-form category onto it. Shopping, the recipe and Cook all read it, so the
// same ingredient wears the same glyph everywhere.
import type { IconName } from "../icons/Icon"

export type Aisle =
	| "produce"
	| "bakery"
	| "meat"
	| "seafood"
	| "dairy"
	| "pantry"
	| "frozen"
	| "beverages"
	| "household"
	| "other"

/** The store walk: aisle order, label and glyph. */
export const AISLES: ReadonlyArray<{ id: Aisle; label: string; icon: IconName }> = [
	{ id: "produce", label: "Produce", icon: "produce" },
	{ id: "bakery", label: "Bakery", icon: "bakery" },
	{ id: "meat", label: "Meat", icon: "forkKnife" },
	{ id: "seafood", label: "Seafood", icon: "seafood" },
	{ id: "dairy", label: "Dairy", icon: "dairy" },
	{ id: "pantry", label: "Pantry", icon: "packaged" },
	{ id: "frozen", label: "Frozen", icon: "frozen" },
	{ id: "beverages", label: "Beverages", icon: "coffee" },
	{ id: "household", label: "Household", icon: "basket" },
	{ id: "other", label: "Other", icon: "bag" },
]

const WORDS: Record<Exclude<Aisle, "other">, string> = {
	produce: "produce|fruit|fruits|vegetable|vegetables|veg|fruits & vegetables|herbs|herb",
	bakery: "bakery|bread|breads",
	meat: "meat|poultry|deli",
	seafood: "seafood|fish",
	dairy: "dairy|egg|eggs|dairy & eggs|cheese",
	pantry:
		"pantry|baking|canned|condiments|spice|spices|dry goods|grains|grain|oils|snacks|legumes|legume|nuts|nut",
	frozen: "frozen",
	beverages: "beverages|drinks|beverage",
	household: "household|cleaning|paper goods|home",
}

const AISLE_OF = new Map(
	Object.entries(WORDS).flatMap(([aisle, words]) =>
		words.split("|").map((word) => [word, aisle as Aisle] as const),
	),
)

const ICON_OF = new Map(AISLES.map((aisle) => [aisle.id, aisle.icon]))

/** A backend category on the store walk. Unknown (incl. personal, pet) is Other. */
export function aisleOf(category: string | undefined): Aisle {
	return AISLE_OF.get(category?.trim().toLowerCase() ?? "") ?? "other"
}

/** The glyph of a backend category's aisle; a bag when the aisle is unknown. */
export const aisleIcon = (category: string | undefined): IconName =>
	ICON_OF.get(aisleOf(category)) ?? "bag"
