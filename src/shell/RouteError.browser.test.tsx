// A route that cannot draw: a chunk gone after a deploy (a tab left open across it) says Buna has
// been updated, anything else says something went wrong, and both offer Reload. The root route
// (src/routes/__root.tsx) takes RouteError as its errorComponent, as this router does.
import "@/design-system/styles/app.css"
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router"
import { lazy, type ReactNode } from "react"
import { describe, expect, it } from "vitest"
import { render } from "vitest-browser-react"
import { RouteError } from "./RouteError"

function appAt(component: () => ReactNode) {
	const root = createRootRoute({
		component: () => <Outlet />,
		errorComponent: RouteError,
	})
	const plan = createRoute({ getParentRoute: () => root, path: "/plan", component })
	return createRouter({
		routeTree: root.addChildren([plan]),
		history: createMemoryHistory({ initialEntries: ["/plan"] }),
	})
}

describe("a route that cannot draw", () => {
	it("whose chunk is gone says Buna has been updated, with Reload", async () => {
		const Gone = lazy(() =>
			Promise.reject(
				new TypeError(
					"Failed to fetch dynamically imported module: https://buna.test/assets/plan-old.js",
				),
			),
		)
		const screen = await render(<RouterProvider router={appAt(() => <Gone />)} />)
		await expect
			.element(screen.getByRole("heading", { name: "Buna has been updated" }))
			.toBeVisible()
		await expect.element(screen.getByRole("button", { name: "Reload" })).toBeVisible()
	})

	it("for any other reason says something went wrong, with Reload", async () => {
		function Broken(): never {
			throw new Error("A row without an id")
		}
		const screen = await render(<RouterProvider router={appAt(() => <Broken />)} />)
		await expect
			.element(screen.getByRole("heading", { name: "Something went wrong" }))
			.toBeVisible()
		await expect.element(screen.getByRole("button", { name: "Reload" })).toBeVisible()
	})
})
