import "@/design-system/styles/app.css"
import {
	createLazyRoute,
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router"
import { expect, test } from "vitest"
import { render } from "vitest-browser-react"
import { router } from "./router"

test("a fresh load shows Loading while the matched route's chunk is still loading", async () => {
	let release = () => {}
	const chunk = new Promise<void>((resolve) => {
		release = resolve
	})
	const root = createRootRoute({ component: Outlet })
	const claim = createRoute({ getParentRoute: () => root, path: "/claim" }).lazy(async () => {
		await chunk
		return createLazyRoute("/claim")({ component: () => <main>Claim ready</main> })
	})
	const delayed = createRouter({
		defaultPendingComponent: router.options.defaultPendingComponent,
		defaultPendingMs: router.options.defaultPendingMs,
		defaultPendingMinMs: router.options.defaultPendingMinMs,
		routeTree: root.addChildren([claim]),
		history: createMemoryHistory({ initialEntries: ["/claim?token=test-link"] }),
	})
	const screen = await render(<RouterProvider router={delayed} />)
	try {
		await expect
			.element(screen.getByRole("main", { name: "Loading" }), { timeout: 300 })
			.toHaveAttribute("aria-busy", "true")
	} finally {
		release()
	}
	await expect.element(screen.getByText("Claim ready")).toBeVisible()
})
