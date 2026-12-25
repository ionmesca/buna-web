// Where a page stands after a navigation. A new page starts at its top and Back returns to where it
// was left; a step that only changes the address of the page already on screen (a sheet, the recipe
// beside the Plan, the Ask panel, the servings) leaves it where it is. A search word that puts another
// list on the page starts at the top too.
import type { AnyRouter } from "@tanstack/react-router"

interface Place {
	pathname: string
	search: Record<string, unknown>
}

/** The search words that choose what the page lists. Any other word opens something over it. */
const LISTS = ["tab", "view", "group", "filter", "q", "tags", "cuisines", "time", "session"]

/** Pure: whether the page behind stays the same one, showing the same list. */
export function samePlace(from: Place, to: Place): boolean {
	return (
		from.pathname === to.pathname &&
		LISTS.every((word) => JSON.stringify(from.search[word]) === JSON.stringify(to.search[word]))
	)
}

/** What scrolls on desktop, where the window does not (AppShell's main column). */
export const PAGE_SCROLLER = "#main"

/** How far back a page's own ‹ looks for the page it names. */
const TRAIL = 12

/** Each history entry carries the pages behind it, nearest first, so ‹ can go back to the entry it
 *  names (where the page stood, its search, its filters) instead of opening that page anew. */
declare module "@tanstack/react-router" {
	interface HistoryState {
		trail?: string[]
	}
}

/** Pure: how many entries back the page at `path` is; 0 when it is not behind this one. */
export function stepsBack(trail: string[] | undefined, path: string): number {
	return (trail ?? []).indexOf(path) + 1
}

/** Every navigation the app makes goes through `commitLocation`, so the rules stand here once. A
 *  caller that says `resetScroll` itself is obeyed; Back and Forward restore by themselves. */
export function keepPlaceBehindSheets<R extends AnyRouter>(router: R): R {
	const commit = router.commitLocation
	router.commitLocation = (next) => {
		const here = router.latestLocation
		const behind = here.state.trail ?? []
		const trail = next.replace ? behind : [here.pathname, ...behind].slice(0, TRAIL)
		return commit({
			...next,
			state: { ...next.state, trail },
			resetScroll: next.resetScroll ?? !samePlace(here, next),
		})
	}
	return router
}
