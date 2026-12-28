// The sidebar count's own read (ShoppingCount, drawn at first paint): the same live query as the
// list, so one subscription, counted straight from the wire. Mapping lines needs rules.ts and its
// aisle table, which load with the Shopping screen instead (docs/decisions/2026-10-04-int-bundle.md).
import { api, type Loadable, querySpec, remembered, useBackendQuery } from "@/backend"
import { activeListSchema } from "@/backend/schemas/shopping"

const linesLeftSpec = remembered(
	querySpec(api.shoppingLists.getActiveListByHousehold, {}, (raw) => {
		const active = activeListSchema.parse(raw)
		return active ? active.items.filter((item) => !item.checked).length : 0
	}),
)

/** How many lines on the active list are still to buy, live. */
export function useLinesLeft(): Loadable<number> {
	return useBackendQuery(linesLeftSpec)
}

const freshSpec = remembered(
	querySpec(api.shoppingLists.getActiveListByHousehold, {}, (raw) => {
		const items = activeListSchema.parse(raw)?.items ?? []
		return items.some((item) => item.checked) ? 0 : items.length
	}),
)

/** The lines of a list nobody has ticked anything on; 0 once somebody has, and until it is known. */
export function useFreshList(): number {
	const list = useBackendQuery(freshSpec)
	return list.status === "ready" ? list.data : 0
}
