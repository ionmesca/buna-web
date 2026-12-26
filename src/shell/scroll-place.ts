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
		/** The page right behind had a recipe open beside its list: where Cook leads back to. */
		beside?: boolean
	}
}

/** Pure: how many entries back the page at `path` is; 0 when it is not behind this one. */
export function stepsBack(trail: string[] | undefined, path: string): number {
	return (trail ?? []).indexOf(path) + 1
}

/** Pure: the page's search without what was open over it. ‹ leads to the page, not back into the
 *  sheet it was left from; null when nothing was open. */
export function withoutSheets(search: Record<string, unknown>) {
	const { sheet, meal, review, ...rest } = search
	return sheet || meal || review ? rest : null
}

/** ‹ through the history: to the nearest entry at `path`; false when it is not behind this one.
 *  Without a path, to the list this page was opened beside; false when it was opened anywhere else.
 *  Going back takes a moment, and a second press in it must not go back twice. */
export function backThrough(router: AnyRouter): (path?: string) => boolean {
	const { history } = router
	let leaving = false
	return (to) => {
		if (leaving) return true
		const { trail, beside } = history.location.state
		const path = to ?? (beside ? trail?.[0] : undefined)
		const steps = path ? stepsBack(trail, path) : 0
		if (!path || steps === 0) return false
		leaving = true
		const landed = () => {
			clearTimeout(late)
			stop()
			leaving = false
		}
		const stop = history.subscribe(() => {
			landed()
			const search = withoutSheets(router.latestLocation.search)
			if (search && router.latestLocation.pathname === path)
				void router.navigate({ to: path, search, replace: true, resetScroll: false })
		})
		// A page that keeps the person (edits to discard) never moves: ‹ works again after this.
		const late = setTimeout(landed, 500)
		history.go(-steps)
		return true
	}
}

/** Every navigation the app makes goes through `commitLocation`, so the rules stand here once. A
 *  caller that says `resetScroll` itself is obeyed; Back and Forward restore by themselves. */
export function keepPlaceBehindSheets<R extends AnyRouter>(router: R): R {
	const commit = router.commitLocation
	router.commitLocation = (next) => {
		const here = router.latestLocation
		// The address already open adds no entry (the router compares the state too).
		const adds = !next.replace && next.href !== here.href
		const trail = adds
			? [here.pathname, ...(here.state.trail ?? [])].slice(0, TRAIL)
			: here.state.trail
		const beside = adds ? Boolean(here.search.read) : here.state.beside
		return commit({
			...next,
			state: trail ? { ...next.state, trail, beside } : next.state,
			resetScroll: next.resetScroll ?? !samePlace(here, next),
		})
	}
	return router
}
