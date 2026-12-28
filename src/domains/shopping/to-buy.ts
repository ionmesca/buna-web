// What is still to buy for one recipe, from the same live list as the sidebar's count (lines-left.ts):
// the lines not ticked yet that this recipe put there.
import { useMemo } from "react"
import { api, querySpec, remembered, useBackendQuery } from "@/backend"
import { activeListSchema, type ShoppingItem } from "@/backend/schemas/shopping"

export interface ToBuyLine {
	id: string
	imageUrl?: string
}

/** The ledger names the recipe; a household without one has only its title. */
const isFor = (item: ShoppingItem, recipeId: string, title: string) =>
	item.sources?.length
		? item.sources.some((source) => source.origin?.recipeId === recipeId)
		: (item.recipeSources ?? []).some((source) => source.recipeTitle === title)

export function linesToBuy(items: ShoppingItem[], recipeId: string, title: string): ToBuyLine[] {
	return items
		.filter((item) => !item.checked && isFor(item, recipeId, title))
		.map((item) => ({ id: item._id, imageUrl: item.ingredientVisual?.imageUrl ?? item.imageUrl }))
}

const itemsSpec = remembered(
	querySpec(
		api.shoppingLists.getActiveListByHousehold,
		{},
		(raw) => activeListSchema.parse(raw)?.items ?? [],
	),
)

/** Empty while the list is on its way: nothing is claimed before it is known. */
export function useToBuy(recipeId: string, title: string): ToBuyLine[] {
	const list = useBackendQuery(itemsSpec)
	const items = list.status === "ready" ? list.data : null
	return useMemo(() => (items ? linesToBuy(items, recipeId, title) : []), [items, recipeId, title])
}
