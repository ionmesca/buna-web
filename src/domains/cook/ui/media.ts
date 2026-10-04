// Layout questions Cook asks of the window, live. Desktop (≥ 700 px) gets the top row and the
// dock's popover; ≥ 1100 px keeps the ingredients rail open beside the wheel (plan 3.4 S7).
import { useSyncExternalStore } from "react"

export const DESKTOP = "(min-width: 43.75rem)"
export const RAIL = "(min-width: 68.75rem)"

export function useMatches(query: string): boolean {
	return useSyncExternalStore(
		(onChange) => {
			const list = window.matchMedia(query)
			list.addEventListener("change", onChange)
			return () => list.removeEventListener("change", onChange)
		},
		() => window.matchMedia(query).matches,
		() => false,
	)
}
