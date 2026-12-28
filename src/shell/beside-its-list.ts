// A recipe's address on the desktop. `/recipes/<id>` is a page of its own on a phone; on the desktop a
// recipe always has its list at its left, so the same address opens it beside the list on screen, or
// beside the Library, and a planned meal's beside the Plan. The router is told before it takes a step, not
// by the route: a route that redirects waits, and a phone's slide would start from an empty page.
import { type AnyRouter, useRouter } from "@tanstack/react-router"
import { useEffect } from "react"
import { currentFrame } from "./frame"
import { withoutSheets } from "./scroll-place"

interface Page {
	pathname: string
	search: Record<string, unknown>
}

/** `/recipes/new` is the editor on a blank recipe: a cover of its own, on the desktop too. */
const RECIPE = /^\/recipes\/(?!new\/?$)([^/]+)\/?$/
/** The pages that show a recipe beside themselves (ReadBeside). */
const LISTS = /^\/(library(\/activity|\/collections\/[^/]+)?|shopping)\/?$/

/** The name in the address, or null where it can't be read ("50%"), which is the router's to tell. */
function recipeOf(pathname: string) {
	try {
		return decodeURIComponent(RECIPE.exec(pathname)?.[1] ?? "")
	} catch {
		return ""
	}
}

/** Pure: where a recipe's address leads on the desktop from the page that is open, if any; null for
 *  any other address. */
export function besideItsList(
	to: Page,
	here?: Page,
): { to: string; search: Record<string, unknown> } | null {
	const recipe = recipeOf(to.pathname)
	if (!recipe) return null
	const { slot, dish, servings } = to.search
	const stays = here && (slot ? here.pathname === "/plan" : LISTS.test(here.pathname))
	const list = stays ? here.pathname : slot ? "/plan" : "/library"
	const { ask, ...shown } = stays ? (withoutSheets(here.search) ?? here.search) : {}
	const read = slot
		? { read: [slot, dish].filter(Boolean).join(":"), of: recipe }
		: { read: recipe }
	return { to: list, search: { ...shown, ...read, servings } }
}

const desktop = () => currentFrame() === "desktop"

/** On the desktop every step to a recipe's address opens it beside a list, and so does the address the
 *  app was opened at. Where one is open there already it takes its place, as a press on another card
 *  does. A step within a recipe that is a page (useBesideItsList) leaves it one. */
export function besideLists<R extends AnyRouter>(router: R): R {
	const first = desktop() && besideItsList(router.latestLocation)
	if (first) router.history.replace(router.buildLocation(first).href, router.history.location.state)
	const commit = router.commitLocation
	router.commitLocation = (next) => {
		const here = router.latestLocation
		const beside = desktop() && next.pathname !== here.pathname ? besideItsList(next, here) : null
		if (!beside) return commit(next)
		const swaps = Boolean(here.search.read) && here.pathname === beside.to
		return router.navigate({ ...beside, replace: next.replace || swaps })
	}
	return router
}

/** For the recipe's page: Back or Forward to one that a narrower window left behind puts it beside its
 *  list too. A phone turned on its side with one open keeps the page, and the place in it. */
export function useBesideItsList() {
	const router = useRouter()
	useEffect(() => {
		const beside = desktop() && besideItsList(router.latestLocation)
		if (beside) void router.navigate({ ...beside, replace: true })
	}, [router])
}
