// A recipe's address on the desktop. `/recipes/<id>` is a page of its own on a phone; on the desktop a
// recipe always has its list at its left, so the same address opens it beside the list on screen, or
// beside the Library, and a planned meal's beside the Plan. The router is told before it takes a step, not
// by the route: a route that redirects waits, and a phone's slide would start from an empty page.
import type { AnyRouter } from "@tanstack/react-router"
import { currentFrame } from "./frame"
import { withoutSheets } from "./scroll-place"

interface Page {
	pathname: string
	search: Record<string, unknown>
}

const RECIPE = /^\/recipes\/([^/]+)\/?$/
/** The pages of recipes that show one beside themselves (ReadBeside). */
const LISTS = /^\/library(\/collections\/[^/]+)?\/?$/

/** Pure: where a recipe's address leads on the desktop from the page that is open, if any; null for
 *  any other address. */
export function besideItsList(
	to: Page,
	here?: Page,
): { to: string; search: Record<string, unknown> } | null {
	const id = RECIPE.exec(to.pathname)?.[1]
	if (!id) return null
	const { slot, dish, servings } = to.search
	const read = slot ? [slot, dish].filter(Boolean).join(":") : decodeURIComponent(id)
	const stays = here && (slot ? here.pathname === "/plan" : LISTS.test(here.pathname))
	const list = stays ? here.pathname : slot ? "/plan" : "/library"
	const { ask, ...shown } = stays ? (withoutSheets(here.search) ?? here.search) : {}
	return { to: list, search: { ...shown, read, servings } }
}

/** On the desktop every step to a recipe's address opens it beside a list, and so does the address the
 *  app was opened at. Where one is open there
 *  already it takes its place, as a press on another card does. */
export function besideLists<R extends AnyRouter>(router: R): R {
	const desktop = () => currentFrame() === "desktop"
	const first = desktop() && besideItsList(router.latestLocation)
	if (first) router.history.replace(router.buildLocation(first).href, router.history.location.state)
	const commit = router.commitLocation
	router.commitLocation = (next) => {
		const here = router.latestLocation
		const beside = desktop() ? besideItsList(next, here) : null
		if (!beside) return commit(next)
		const swaps = Boolean(here.search.read) && here.pathname === beside.to
		return router.navigate({ ...beside, replace: next.replace || swaps })
	}
	return router
}
