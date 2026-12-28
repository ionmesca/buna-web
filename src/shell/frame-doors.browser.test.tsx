// The doors in the frame: the phone's tabs with the wash behind the current one, Settings as a page
// over the rooms and its way back, and Ask, which is the Chat room on a phone and a panel that slides on
// desktop.
import "@/design-system/styles/app.css"
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	Outlet,
	type RouterHistory,
	RouterProvider,
} from "@tanstack/react-router"
import type { ReactNode } from "react"
import { afterEach, expect, test } from "vitest"
import { cdp, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { chatWorld } from "../../fixtures/household/chat-world"
import { AppShell } from "./AppShell"
import { useRoomBehind } from "./room-behind"
import { ScreenFrame } from "./ScreenFrame"
import { keepPlaceBehindSheets } from "./scroll-place"
import { PassThroughGate, ShellSlotsProvider } from "./slots-context"
import { shellUi } from "./ui-store"

afterEach(async () => {
	shellUi.reset()
	await cdp().send("Emulation.setEmulatedMedia", { features: [] })
	await page.viewport(414, 896)
})

/** Settings' own home, with the way back to the room it was opened from (routes/settings.index.tsx). */
function SettingsHome() {
	const { href, label } = useRoomBehind("plan")
	return (
		<ScreenFrame title="Settings" back={{ href, label, action: "close_settings" }}>
			Rows
		</ScreenFrame>
	)
}

/** The shell over a few plain rooms. A reload keeps the tab's history: hand over the last one's. */
async function openAt(
	entries: string[],
	[width, height]: [number, number],
	history: RouterHistory = createMemoryHistory({ initialEntries: entries }),
) {
	await page.viewport(width, height)
	const root = createRootRoute({
		component: () => (
			<ShellSlotsProvider slots={{ SessionGate: PassThroughGate }}>
				<AppShell>
					<Outlet />
				</AppShell>
			</ShellSlotsProvider>
		),
	})
	const room = (path: string, component: () => ReactNode) =>
		createRoute({ getParentRoute: () => root, path, component })
	const router = keepPlaceBehindSheets(
		createRouter({
			routeTree: root.addChildren([
				room("/plan", () => <ScreenFrame title="Plan">Meals</ScreenFrame>),
				room("/library", () => <ScreenFrame title="Library">Recipes</ScreenFrame>),
				room("/chat", () => <ScreenFrame title="Chat">Talk</ScreenFrame>),
				room("/settings", SettingsHome),
				room("/settings/household", () => (
					<ScreenFrame
						title="Household"
						back={{ href: "/settings", action: "go_settings", label: "Settings" }}
					>
						Members
					</ScreenFrame>
				)),
			]),
			history,
		}),
	)
	const world = chatWorld({
		seed: false,
		navigate: (to) => void router.navigate({ href: to }),
	})
	const view = await render(world.wrap(<RouterProvider router={router} />))
	return { view, router, at: () => router.state.location.href }
}

const PHONE: [number, number] = [390, 844]
const DESKTOP: [number, number] = [1440, 900]
/** Out of Settings. */
const leave = (view: Awaited<ReturnType<typeof openAt>>["view"], room: string) =>
	userEvent.click(view.getByRole("link", { name: `Back to ${room}` }))
/** Settings, from the menu behind the person's own picture. */
const openSettings = async (view: Awaited<ReturnType<typeof openAt>>["view"]) => {
	await userEvent.click(view.getByRole("button", { name: "Account and settings" }))
	await userEvent.click(view.getByRole("button", { name: "Settings", exact: true }))
}
const calm = () =>
	cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: "reduce" }],
	})
const wash = () => {
	const node = document.querySelector<HTMLElement>("[data-slot='current-tab']")
	if (!node) throw new Error("No wash behind the current tab")
	return node
}
const left = (node: Element) => Math.round(node.getBoundingClientRect().left)

test("the wash stands behind the current tab at first paint and glides to the next", async () => {
	const { view } = await openAt(["/library"], PHONE)
	const tab = (name: string) => view.getByRole("navigation").getByRole("link", { name })
	await expect.element(tab("Library")).toHaveAttribute("aria-current", "page")
	expect(wash().getAnimations()).toHaveLength(0)
	expect(left(wash())).toBe(left(tab("Library").element()))
	await userEvent.click(tab("Plan"))
	await expect.poll(() => wash().getAnimations().length).toBe(1)
	await expect.poll(() => left(wash())).toBe(left(tab("Plan").element()))
})

test("under reduced motion the wash is simply on the next tab", async () => {
	await calm()
	const { view } = await openAt(["/library"], PHONE)
	const plan = view.getByRole("navigation").getByRole("link", { name: "Plan" })
	await userEvent.click(plan)
	await expect.element(plan).toHaveAttribute("aria-current", "page")
	expect(wash().getAnimations()).toHaveLength(0)
	expect(left(wash())).toBe(left(plan.element()))
})

test("Settings covers the rooms: no tabs, no +, and ‹ goes back to the room it was opened from", async () => {
	const { view, router, at } = await openAt(["/plan"], PHONE)
	await openSettings(view)
	await expect.element(view.getByRole("heading", { name: "Settings" })).toBeVisible()
	await expect.element(view.getByRole("navigation", { name: "Rooms" })).not.toBeInTheDocument()
	await expect.element(view.getByRole("button", { name: "Add or ask" })).not.toBeInTheDocument()
	// Through a section and back, then out: the Plan it left, not a new one on top.
	await router.navigate({ href: "/settings/household" })
	await userEvent.click(view.getByRole("link", { name: "Back to Settings" }))
	await leave(view, "Plan")
	await expect.poll(at).toBe("/plan")
	expect(router.history.location.state.__TSR_index).toBe(0)
	await expect.element(view.getByRole("navigation", { name: "Rooms" })).toBeVisible()
})

test("‹ leaves for Plan when Settings was the first page", async () => {
	const { view, at } = await openAt(["/settings"], PHONE)
	await leave(view, "Plan")
	await expect.poll(at).toBe("/plan")
})

test("‹ after a reload in Settings goes back to the room it was opened from", async () => {
	const { view, router } = await openAt(["/plan", "/library"], PHONE)
	await openSettings(view)
	await expect.element(view.getByRole("heading", { name: "Settings" })).toBeVisible()
	await view.unmount()

	const again = await openAt([], PHONE, router.history)
	await leave(again.view, "Library")
	await expect.poll(again.at).toBe("/library")
	expect(router.history.location.state.__TSR_index, "the Library it left, not a new one").toBe(1)
	router.history.back()
	await expect.poll(again.at).toBe("/plan")
})

test("a Settings address typed into a tab knows nothing of the pages before it", async () => {
	const first = await openAt(["/library"], PHONE)
	await expect.element(first.view.getByRole("heading", { name: "Library" })).toBeVisible()
	await first.view.unmount()

	const typed = await openAt(["/settings"], PHONE)
	await typed.router.navigate({ href: "/settings/household" })
	await userEvent.click(typed.view.getByRole("link", { name: "Back to Settings" }))
	await leave(typed.view, "Plan")
	await expect.poll(typed.at).toBe("/plan")
})

test("a link that asks for the Ask panel opens Chat on a phone, in place", async () => {
	const { router, at } = await openAt(["/library", "/plan?ask=1"], PHONE)
	await expect.poll(at).toBe("/chat")
	expect(router.history.location.state.__TSR_index).toBe(1)
})

test("a press slides the Ask panel in and out; it is out of reach while it leaves", async () => {
	const { view } = await openAt(["/plan"], DESKTOP)
	await userEvent.click(view.getByRole("button", { name: /^Ask Buna/ }))
	const panel = view.getByRole("complementary", { name: "Ask Buna" })
	const node = panel.element()
	await expect.poll(() => node.getAnimations().length).toBeGreaterThan(0)
	await expect.poll(() => left(node)).toBe(1440 - 384 - 8)
	await userEvent.click(view.getByRole("button", { name: "Close Ask Buna" }))
	await expect.element(panel).not.toBeInTheDocument()
	await expect.poll(() => node.isConnected).toBe(false)
	await expect.element(view.getByRole("button", { name: /^Ask Buna/ })).toHaveFocus()
})

test("a key shows and hides the Ask panel at once", async () => {
	await openAt(["/plan"], DESKTOP)
	await userEvent.keyboard("a")
	const aside = () => document.querySelector("[data-shell='ask-panel']")
	await expect.poll(aside).not.toBeNull()
	const node = aside() as HTMLElement
	expect(node.getAnimations()).toHaveLength(0)
	expect(left(node)).toBe(1440 - 384 - 8)
	await userEvent.keyboard("{Escape}")
	await expect.poll(aside).toBeNull()
})
