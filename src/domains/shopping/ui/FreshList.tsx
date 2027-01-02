// How many lines wait on a list nobody has ticked anything on yet, for the Plan before the first dinner. Whoever has
// shopped from a list on this device knows the way: a list that was cleared or has one new thing on it is no first one.
import type { ReactNode } from "react"
import { api, querySpec, remembered, useBackendQuery } from "@/backend"
import { activeListSchema } from "@/backend/schemas/shopping"
import { begun } from "../first-list"

const freshSpec = remembered(
	querySpec(api.shoppingLists.getActiveListByHousehold, {}, (raw) => {
		const items = activeListSchema.parse(raw)?.items ?? []
		return items.some((item) => item.checked) ? 0 : items.length
	}),
)

/** 0 once somebody has ticked something, and until it is known. */
export function FreshList({ children }: { children(lines: number): ReactNode }) {
	const list = useBackendQuery(freshSpec)
	return children(list.status === "ready" && !begun() ? list.data : 0)
}
