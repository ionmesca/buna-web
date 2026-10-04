import { createRouter } from "@tanstack/react-router"
import { sessionRouting } from "./domains/session"
import { routeTree } from "./routeTree.gen"
import { navTransitionTypes, supportsTypedViewTransitions } from "./shell/nav-motion"

export const router = createRouter({
	routeTree,
	// Boot supplies the live auth seam through RouterProvider before the first match loads.
	context: { auth: undefined },
	defaultPendingComponent: sessionRouting.Splash,
	// Splash owns the 150 ms grace. The router must draw it immediately and never prolong it.
	defaultPendingMs: 0,
	defaultPendingMinMs: 0,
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
