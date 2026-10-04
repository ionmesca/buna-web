import { createRootRoute, Outlet } from "@tanstack/react-router"
import { AppShell } from "@/shell/AppShell"
import { BarePlaceholder } from "@/shell/RoutePlaceholder"

// The app frame wraps every route; routes stay thin (AGENTS.md › Shape).
export const Route = createRootRoute({
	component: () => (
		<AppShell>
			<Outlet />
		</AppShell>
	),
	notFoundComponent: () => (
		<BarePlaceholder
			title="Nothing here"
			note="This page doesn't exist. Plan is a good place to start."
		/>
	),
})
