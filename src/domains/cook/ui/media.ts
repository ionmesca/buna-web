// The layout question Cook asks of the window, live: from 700 px it is in the page's card, under that it
// has the phone's screen.
import { useSyncExternalStore } from "react"

export const DESKTOP = "(min-width: 43.75rem)"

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
