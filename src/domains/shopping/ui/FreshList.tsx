// How many lines wait on a list nobody has ticked anything on yet, for the Plan before the first dinner.
import type { ReactNode } from "react"
import { useFreshList } from "../lines-left"

export function FreshList({ children }: { children(lines: number): ReactNode }) {
	return children(useFreshList())
}
