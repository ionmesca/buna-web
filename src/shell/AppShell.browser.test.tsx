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
import { afterEach, expect, test } from "vitest"
import { cdp, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import { type AuthPort, BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend } from "@/backend/fake"
import { observeConnection } from "@/backend/query"
import { createScreenContext, ScreenContextProvider } from "@/context"
import { PlusAskField } from "@/domains/chat"
import { chatWorld } from "../../fixtures/household/chat-world"
import { AppShell } from "./AppShell"
import { shellActions } from "./actions"
import { PassThroughGate, ShellSlotsProvider } from "./slots-context"
import { shellUi } from "./ui-store"

afterEach(async () => {
	shellUi.reset()
	document.documentElement.removeAttribute("data-theme")
	await cdp().send("Emulation.setEmulatedMedia", { features: [] })
	await page.viewport(414, 896)
})

async function phoneShell(theme: "light" | "dark") {
	await page.viewport(390, 844)
	document.documentElement.dataset.theme = theme
	const world = chatWorld({ seed: false })
	const root = createRootRoute({
		component: () => (
			<ShellSlotsProvider slots={{ SessionGate: PassThroughGate, PlusAskField }}>
				<AppShell>
					<h1>Plan</h1>
				</AppShell>
			</ShellSlotsProvider>
		),
	})
	const plan = createRoute({ getParentRoute: () => root, path: "/plan" })
	const router = createRouter({
		routeTree: root.addChildren([plan]),
		history: createMemoryHistory({ initialEntries: ["/plan"] }),
	})
	const view = await render(world.wrap(<RouterProvider router={router} />))
	await expect.element(view.getByRole("navigation", { name: "Rooms" })).toBeVisible()
	return view
}

for (const theme of ["light", "dark"] as const) {
	test(`the phone Ask field shows its focus line when focused (${theme})`, async () => {
		const view = await phoneShell(theme)
		shellUi.open("plus", true)
		const field = view.getByRole("textbox", { name: "Ask Buna" })
		await expect.element(field).toBeVisible()
		const bar = field.element().closest(".material-chrome")
		if (!bar) throw new Error("Ask field has no capsule")
		const shadow = () => getComputedStyle(bar).boxShadow
		expect(shadow()).not.toContain("1.5px")
		await userEvent.click(field)
		await expect.element(field).toHaveFocus()
		expect(shadow()).toContain("1.5px")
		expect(shadow()).toContain("inset")
		await userEvent.keyboard("{Tab}")
		expect(shadow()).not.toContain("1.5px")
	})

	test(`the phone tab capsule and gaps go solid under reduced transparency (${theme})`, async () => {
		const view = await phoneShell(theme)
		const tabs = view.getByRole("navigation", { name: "Rooms" }).element()
		const plus = view.getByRole("button", { name: "Add or ask" }).element()
		const edge = document.querySelector("[data-shell='edge-dissolve']")
		if (!edge) throw new Error("No edge dissolve")
		expect(getComputedStyle(tabs).backdropFilter).not.toBe("none")
		expect(getComputedStyle(edge).backgroundImage).not.toContain("transparent 0px")
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
		})
		expect(window.matchMedia("(prefers-reduced-transparency: reduce)").matches).toBe(true)
		for (const capsule of [tabs, plus]) {
			const style = getComputedStyle(capsule)
			expect(style.backdropFilter).toBe("none")
			expect(style.backgroundColor).toBe(
				theme === "light" ? "rgb(255, 255, 255)" : "rgb(46, 41, 32)",
			)
		}
		// The solid ground reaches 64 px: the bar's 8 px inset plus its 56 px height,
		// including the space between the tabs and the detached + circle.
		expect(getComputedStyle(edge).backgroundImage).toMatch(/64px, .* 0px\)$/)
	})
}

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
