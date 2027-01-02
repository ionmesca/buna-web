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
import { afterEach, describe, expect, it, vi } from "vitest"
import { render } from "vitest-browser-react"
import { RouteError, routeErrorWith } from "./RouteError"

function appAt(component: () => ReactNode, errorComponent = RouteError) {
	const root = createRootRoute({ component: () => <Outlet />, errorComponent })
	const plan = createRoute({ getParentRoute: () => root, path: "/plan", component })
	return createRouter({
		routeTree: root.addChildren([plan]),
		history: createMemoryHistory({ initialEntries: ["/plan"] }),
	})
}

afterEach(() => vi.unstubAllGlobals())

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

	it("still says so, with Reload, when the page's own chunk is gone too or stalls", async () => {
		// After a deploy the page's own chunk is usually gone as well (Safari's words this time).
		const Gone = lazy(() => Promise.reject(new TypeError("Importing a module script failed.")))
		for (const loadPage of [
			() => Promise.reject(new TypeError("Importing a module script failed.")),
			() => new Promise<never>(() => {}),
		]) {
			const screen = await render(
				<RouterProvider router={appAt(() => <Gone />, routeErrorWith(loadPage, 100))} />,
			)
			await expect
				.element(screen.getByRole("heading", { name: "Buna has been updated" }))
				.toBeVisible()
			await expect.element(screen.getByRole("button", { name: "Reload" })).toBeVisible()
			await screen.unmount()
		}
	})

	it("for any other reason says something went wrong, with Reload, and tells the host's log", async () => {
		const heard = vi.fn()
		vi.stubGlobal("bunaTrouble", heard)
		function Broken(): never {
			throw new Error("A row without an id")
		}
		const screen = await render(<RouterProvider router={appAt(() => <Broken />)} />)
		await expect
			.element(screen.getByRole("heading", { name: "Couldn't open this page" }))
			.toBeVisible()
		await expect.element(screen.getByRole("button", { name: "Reload" })).toBeVisible()
		expect(heard).toHaveBeenCalledWith("page", new Error("A row without an id"))
	})
})
