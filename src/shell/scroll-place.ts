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

/** Every navigation the app makes goes through `commitLocation`, so the rule stands here once. A
 *  caller that says `resetScroll` itself is obeyed; Back and Forward restore by themselves. */
export function keepPlaceBehindSheets<R extends AnyRouter>(router: R): R {
	const commit = router.commitLocation
	router.commitLocation = (next) =>
		commit({ ...next, resetScroll: next.resetScroll ?? !samePlace(router.latestLocation, next) })
	return router
}
