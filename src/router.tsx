import { type AnyRouter, createRouter, type RouterHistory } from "@tanstack/react-router"
import { sessionRouting } from "./domains/session"
import { parseSearch, stringifySearch } from "./lib/search-params"
import { routeTree } from "./routeTree.gen"
import { besideLists } from "./shell/beside-its-list"
import { navTransitionTypes, supportsTypedViewTransitions } from "./shell/nav-motion"
import { keepPlaceBehindSheets, PAGE_SCROLLER, placeKey } from "./shell/scroll-place"

const buildRouter = (history?: RouterHistory) =>
	createRouter({
		routeTree,
		parseSearch,
		stringifySearch,
		// Boot supplies the live auth seam through RouterProvider before the first match loads.
		context: { auth: undefined },
		defaultPendingComponent: sessionRouting.Splash,
		// Splash owns the 150 ms grace. The router must draw it immediately and never prolong it.
		defaultPendingMs: 0,
		defaultPendingMinMs: 0,
		defaultPreload: "intent",
		scrollRestoration: true,
		// Read once, as the router is made.
		getScrollRestorationKey: placeKey,
		scrollToTopSelectors: [PAGE_SCROLLER],
		// Phone deep pages slide; everything else changes at once. Without type selectors TanStack would
		// start an untyped transition on every navigation, so the guard turns them off entirely.
		defaultViewTransition: supportsTypedViewTransitions() ? { types: navTransitionTypes } : false,
		history,
	})

/** Once a page is up, it stays until the next one can draw; only a long wait shows Splash instead. */
export function keepPageUntilNext<R extends AnyRouter>(router: R): R {
	const stop = router.subscribe("onResolved", () => {
		router.options.defaultPendingMs = 1000
		stop()
	})
	return router
}

/** The app's router; stories pass a memory history (fixtures/household/demo-world.tsx). */
export const createAppRouter = (history?: RouterHistory) =>
	besideLists(keepPlaceBehindSheets(keepPageUntilNext(buildRouter(history))))

export const router = createAppRouter()

/**
 * Starts loading the code of the screen at `pathname`. The root guard holds route chunks until the
 * session answers, so without this the screen's code is asked for only after that round trip. Only
 * code loads here: nothing renders, reads data or skips the guard. A failed load is left to the
 * route, which retries and shows its own error.
 */
export function preloadScreenCode(pathname: string) {
	const [matched] = router.getMatchedRoutes(pathname)
	for (const route of matched) router.loadRouteChunk(route)?.catch(() => undefined)
}

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router
	}
}
