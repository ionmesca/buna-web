import { createRootRouteWithContext, Outlet } from "@tanstack/react-router"
import { lazy, Suspense } from "react"
import { iconsReady } from "@/design-system/icons/Icon"
import { sessionRouting } from "@/domains/session"
import { AppShell } from "@/shell/AppShell"
import { KeptScreens } from "@/shell/kept"
import { RouteError } from "@/shell/RouteError"

const NotFoundScreen = lazy(() =>
	import("@/shell/NotFoundScreen").then((module) => ({ default: module.NotFoundScreen })),
)

// The app frame wraps every route; routes stay thin (AGENTS.md › Shape).
export const Route = createRootRouteWithContext<sessionRouting.SessionRouteContext>()({
	// beforeLoad runs before the matched screen's lazy chunks, including the / → /plan redirect.
	beforeLoad: ({ context, location, abortController }) =>
		sessionRouting.guardSession(context.auth, location, abortController.signal),
	// A screen draws its icons from the catalogue, which loads beside the first load: no route
	// renders before it, so no icon-only control is ever drawn empty. It is asked for before any
	// route chunk and is smaller, so it costs nothing in practice; a failed load (retried) never
	// holds the app (docs/decisions/2026-10-04-int-bundle.md).
	loader: () => iconsReady().catch(() => undefined),
	component: () => (
		<AppShell>
			<KeptScreens>
				<Outlet />
			</KeptScreens>
		</AppShell>
	),
	// A route that cannot draw (a chunk gone after a deploy, or any other error): a calm page, Reload.
	errorComponent: RouteError,
	notFoundComponent: () => (
		<Suspense fallback={null}>
			<NotFoundScreen />
		</Suspense>
	),
})
