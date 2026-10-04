// The sidebar's count beside Shopping (shell slot `ShoppingCount`): the lines still to buy, nothing
// when zero or before the list has loaded (no count is claimed while loading).
import { useLinesLeft } from "../lines-left"

export function ShoppingCount() {
	const left = useLinesLeft()
	if (left.status !== "ready") return null
	return left.data > 0 ? left.data : null
}
