// The frame follows the page the router is drawing, not the one it is loading. Leaving Cook (a
// cover) for a framed room keeps Cook on screen until the room is ready; had the frame changed at
// once, Cook would have been drawn again inside it, and a page that writes its address on arrival
// (Cook's step) would have taken the person straight back.
import "@/design-system/styles/app.css"
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router"
import { useEffect } from "react"
import { expect, test } from "vitest"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import { type AuthPort, BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend } from "@/backend/fake"
import { observeConnection } from "@/backend/query"
import { createScreenContext, ScreenContextProvider } from "@/context"
import { AppShell } from "./AppShell"
import { shellActions } from "./actions"

test("leaving a cover keeps it drawn once, unframed, until the next page is ready", async () => {
	const fake = createFakeBackend()
	const signedOut: AuthPort = {
		getSnapshot: () => ({ status: "signedOut" }),
		subscribe: () => () => {},
	} as unknown as AuthPort
	const runtime: BackendRuntime = {
		mode: "fake",
		client: fake.client,
		auth: signedOut,
		chat: {} as BackendRuntime["chat"],
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
	const screen = createScreenContext()
	const runner = createRunner({
		registry: createRegistry([...shellActions]),
		client: fake.client,
		screen,
	})

	let cookMounts = 0
	function Cook() {
		useEffect(() => {
			cookMounts += 1
		}, [])
		return <h1>Cook</h1>
	}
	let ready = () => {}
	const shoppingReady = new Promise<void>((resolve) => {
		ready = resolve
	})
	const root = createRootRoute({
		component: () => (
			<AppShell>
				<Outlet />
			</AppShell>
		),
	})
	const cook = createRoute({
		getParentRoute: () => root,
		path: "/recipes/$recipeId/cook",
		component: Cook,
	})
	const shopping = createRoute({
		getParentRoute: () => root,
		path: "/shopping",
		// Stands in for the room's chunk on its way.
		loader: () => shoppingReady,
		component: () => <h1>Shopping</h1>,
	})
	const router = createRouter({
		routeTree: root.addChildren([cook, shopping]),
		history: createMemoryHistory({ initialEntries: ["/recipes/r1/cook"] }),
	})

	const view = await render(
		<BackendProvider runtime={runtime}>
			<ScreenContextProvider store={screen}>
				<ActionsProvider runner={runner}>
					<RouterProvider router={router} />
				</ActionsProvider>
			</ScreenContextProvider>
		</BackendProvider>,
	)
	await expect.element(view.getByRole("heading", { name: "Cook" })).toBeVisible()
	expect(document.querySelector("[data-shell]")).toBeNull()
	expect(cookMounts).toBe(1)

	void router.navigate({ to: "/shopping" })
	await expect.poll(() => router.state.location.pathname).toBe("/shopping")
	await new Promise((settle) => setTimeout(settle, 50))
	// Still Cook, still a cover, never drawn a second time.
	await expect.element(view.getByRole("heading", { name: "Cook" })).toBeVisible()
	expect(document.querySelector("[data-shell]")).toBeNull()
	expect(cookMounts).toBe(1)

	ready()
	await expect.element(view.getByRole("heading", { name: "Shopping" })).toBeVisible()
	expect(document.querySelector("[data-shell]")).not.toBeNull()
	expect(router.state.location.pathname).toBe("/shopping")
})
