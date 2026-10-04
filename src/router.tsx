import { createRouter } from "@tanstack/react-router"
import { routeTree } from "./routeTree.gen"
import { navTransitionTypes, supportsTypedViewTransitions } from "./shell/nav-motion"

export const router = createRouter({
	routeTree,
	defaultPreload: "intent",
	scrollRestoration: true,
	// Phone deep pages slide; everything else changes at once. Without type selectors TanStack would
	// start an untyped transition on every navigation, so the guard turns them off entirely.
	defaultViewTransition: supportsTypedViewTransitions() ? { types: navTransitionTypes } : false,
})

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router
	}
}
