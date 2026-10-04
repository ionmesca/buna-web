// The sidebar's count beside Shopping (shell slot `ShoppingCount`): the lines still to buy, nothing
// when zero or before the list has loaded (no count is claimed while loading).
import { useGroceries } from "../data"

export function ShoppingCount() {
	const list = useGroceries()
	if (list.status !== "ready") return null
	const left = list.data.lines.filter((line) => !line.checked).length
	return left > 0 ? left : null
}
