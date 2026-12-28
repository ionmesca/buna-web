// Where a page stands after a navigation. A new page starts at its top and Back returns to where it
// was left; a step that only changes the address of the page already on screen (a sheet, the recipe
// beside the Plan, the Ask panel, the servings) leaves it where it is. A search word that puts another
// list on the page starts at the top too.
import type { AnyRouter, HistoryState, ParsedLocation } from "@tanstack/react-router"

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
		/** The entry right behind is where this one leads back to: the list, for the recipe opened beside
		 *  it; the two of them, for the Cook opened from there. */
		beside?: boolean
		/** The entry that first showed this page: its steps share one place on the page (sheets, the
		 *  recipe beside the list). */
		place?: string
	}
}

/** Pure: how many entries back the page at `path` is; 0 when it is not behind this one. */
export function stepsBack(trail: string[] | undefined, path: string): number {
	return (trail ?? []).indexOf(path) + 1
}

/** Pure: the page's search without what was open over it. ‹ leads to the page, not back into the
 *  sheet it was left from; null when nothing was open. What is still open in `now` stays. */
export function withoutSheets(search: Record<string, unknown>, now: Record<string, unknown> = {}) {
	const { sheet, meal, review, ...rest } = search
	const open = Object.entries({ sheet, meal, review }).filter(([, value]) => value)
	const stay = open.filter(([word, value]) => value === now[word])
	return stay.length < open.length ? { ...rest, ...Object.fromEntries(stay) } : null
}

/** Goes back through the history, once: it takes a moment, and a second press in it must not go back
 *  twice. False while it is on its way. */
export function backOnce({ history }: AnyRouter): (steps: number, arrived?: () => void) => boolean {
	let leaving = false
	return (steps, arrived) => {
		if (leaving) return false
		leaving = true
		const landed = () => {
			clearTimeout(late)
			stop()
			leaving = false
		}
		const stop = history.subscribe(() => {
			landed()
			arrived?.()
		})
		// A page that keeps the person (edits to discard) never moves: going back works again after this.
		const late = setTimeout(landed, 500)
		history.go(-steps)
		return true
	}
}

/** ‹ through the history: to the nearest entry at `path`; false when it is not behind this one.
 *  Without a path, to what this entry was opened beside; false when it was opened anywhere else. */
export function backThrough(router: AnyRouter): (path?: string) => boolean {
	const goBack = backOnce(router)
	return (to) => {
		const { trail, beside } = router.history.location.state
		const path: string = to ?? ((beside && trail?.[0]) || "")
		const steps = stepsBack(trail, path)
		if (steps === 0) return false
		// Closing the recipe beside a list leaves what else is open there: Add a recipe, under it.
		const now = to === undefined ? router.latestLocation.search : {}
		goBack(steps, () => {
			const search = withoutSheets(router.latestLocation.search, now)
			if (search && router.latestLocation.pathname === path)
				void router.navigate({ to: path, search, replace: true, resetScroll: false })
		})
		return true
	}
}

/** The key a page's scroll is kept under (the router's `getScrollRestorationKey`). */
export const placeKey = ({ state, href }: ParsedLocation) => state.place ?? state.__TSR_key ?? href

type Step = ParsedLocation<Record<string, unknown>>

/** What the next entry says of the ones behind it. */
function behind(here: Step, next: Step & { replace?: boolean }): HistoryState {
	const { trail, beside } = here.state
	// The address already open adds no entry (the router compares the state too).
	if (next.href === here.href) return { place: here.state.place, trail, beside }
	const same = samePlace(here, next)
	const place = same ? placeKey(here) : undefined
	const [reads, read] = [Boolean(here.search.read), Boolean(next.search.read)]
	if (!next.replace)
		return {
			place,
			trail: [here.pathname, ...(trail ?? [])].slice(0, TRAIL),
			beside: same ? read && !reads : reads,
		}
	const elsewhere = here.pathname !== next.pathname
	// Out of Cook to the recipe beside the list that Cook was opened from: that list is right behind.
	if (elsewhere && read && !beside) return { place, trail, beside: trail?.[0] === next.pathname }
	// Another list under the recipe is not the one behind it.
	return { place, trail, beside: beside && (same || elsewhere) }
}

/** Every navigation the app makes goes through `commitLocation`, so the rules stand here once. A
 *  caller that says `resetScroll` itself is obeyed; Back and Forward restore by themselves, except
 *  within one place, where the page never moved. */
export function keepPlaceBehindSheets<R extends AnyRouter>(router: R): R {
	const commit = router.commitLocation
	router.commitLocation = (next) => {
		const here = router.latestLocation
		return commit({
			...next,
			state: { ...next.state, ...behind(here, next) },
			resetScroll: next.resetScroll ?? !samePlace(here, next),
		})
	}
	let stays = false
	router.subscribe("onBeforeLoad", ({ fromLocation, toLocation }) => {
		stays = Boolean(fromLocation && samePlace(fromLocation, toLocation))
	})
	router.options.scrollRestoration = () => !stays
	return router
}
