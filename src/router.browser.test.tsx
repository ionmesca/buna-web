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
import { keepPageUntilNext, router } from "./router"

/** The app's own rules for a page that is not ready yet, over pages the test holds back. */
const waiting = {
	defaultPendingComponent: router.options.defaultPendingComponent,
	defaultPendingMs: router.options.defaultPendingMs,
	defaultPendingMinMs: router.options.defaultPendingMinMs,
}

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
		...waiting,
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

test("a press keeps the page being left until the next one can draw", async () => {
	let release = () => {}
	const chunk = new Promise<void>((resolve) => {
		release = resolve
	})
	const root = createRootRoute({ component: Outlet })
	const plan = createRoute({
		getParentRoute: () => root,
		path: "/plan",
		component: () => <main>The plan</main>,
	})
	const chat = createRoute({ getParentRoute: () => root, path: "/chat" }).lazy(async () => {
		await chunk
		return createLazyRoute("/chat")({ component: () => <main>The chat</main> })
	})
	const pressed = keepPageUntilNext(
		createRouter({
			...waiting,
			routeTree: root.addChildren([plan, chat]),
			history: createMemoryHistory({ initialEntries: ["/plan"] }),
		}),
	)
	const screen = await render(<RouterProvider router={pressed} />)
	await expect.element(screen.getByText("The plan")).toBeVisible()
	const gone = pressed.navigate({ to: "/chat" })
	await new Promise((resolve) => setTimeout(resolve, 300))
	await expect.element(screen.getByText("The plan")).toBeVisible()
	release()
	await gone
	await expect.element(screen.getByText("The chat")).toBeVisible()
})
