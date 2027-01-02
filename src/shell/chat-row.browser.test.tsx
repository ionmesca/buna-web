// Chat's composer in the phone bar's row: the tabs draw back to one button beside it and open again
// from there, the button makes way while the field has focus, the composer stands on the keyboard, and
// the ordinary bar is back in every other room.
import "@/design-system/styles/app.css"
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router"
import { afterEach, expect, test, vi } from "vitest"
import { cdp, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { createToaster, showToast, Toaster } from "@/design-system/components/Toast"
import { ChatRoom } from "@/domains/chat"
import { talkAtLength } from "../../fixtures/household/chat"
import { chatWorld } from "../../fixtures/household/chat-world"
import { AppShell } from "./AppShell"
import { ScreenFrame } from "./ScreenFrame"
import { PassThroughGate, ShellSlotsProvider } from "./slots-context"
import { shellUi } from "./ui-store"

afterEach(async () => {
	shellUi.reset()
	localStorage.clear()
	vi.restoreAllMocks()
	await cdp().send("Emulation.setEmulatedMedia", { features: [] })
	await page.viewport(414, 896)
})

async function openAt(entry: string, width = 390, height = 844) {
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
	const router = createRouter({
		routeTree: root.addChildren([
			createRoute({
				getParentRoute: () => root,
				path: "/plan",
				component: () => <ScreenFrame title="Plan">Meals</ScreenFrame>,
			}),
			createRoute({
				getParentRoute: () => root,
				path: "/chat",
				component: () => (
					<ScreenFrame title="Chat">
						<ChatRoom frame="mobile" session={undefined} onSession={() => {}} />
					</ScreenFrame>
				),
			}),
		]),
		history: createMemoryHistory({ initialEntries: [entry] }),
	})
	const world = chatWorld({ navigate: (to) => void router.navigate({ href: to }) })
	talkAtLength(world.fake.db)
	const view = await render(world.wrap(<RouterProvider router={router} />))
	const box = (el: Element) => {
		const { left, right, top, bottom } = el.getBoundingClientRect()
		return { left, right, top, bottom }
	}
	return {
		view,
		at: () => router.state.location.pathname,
		field: view.getByRole("textbox", { name: "Ask Buna" }),
		button: view.getByRole("button", { name: "Rooms" }),
		tab: (name: string) => view.getByRole("navigation").getByRole("link", { name }),
		bar: () => box(view.getByRole("navigation", { name: "Rooms" }).element()),
		row: () => box(document.querySelector("[data-chat-dock] form") as Element),
	}
}

const onAnIPhone = () => vi.spyOn(navigator, "platform", "get").mockReturnValue("iPhone")

/** The page is put at its end again once its first frames are painted (the observer's first word on every
 *  size), which would undo a scroll up made before: wait until some frames in a row change nothing. */
async function standsStill() {
	let [frames, last] = [0, ""]
	while (frames < 5) {
		await new Promise(requestAnimationFrame)
		const now = `${scrollY} ${document.documentElement.scrollHeight}`
		frames = now === last ? frames + 1 : 0
		last = now
	}
}

test.each([
	[268, 54, 8],
	[320, 54, 8],
	[390, 72, 12],
	[430, 72, 12],
])("the composer stands beside the rooms button (%i wide)", async (width, rooms, gap) => {
	const { button, row, bar } = await openAt("/chat", width)
	await expect.element(button).toBeVisible()
	await expect.poll(() => bar().right).toBeCloseTo(20 + rooms, 0)
	await expect.poll(() => row().left).toBeCloseTo(20 + rooms + gap, 0)
	expect(row().right).toBeCloseTo(width - 20, 0)
	expect(row().bottom).toBeCloseTo(bar().bottom, 0)
	expect(row().top).toBeCloseTo(bar().top, 0)
})

test("the button opens the tabs over the composer, and a tab leaves with the whole bar", async () => {
	const { view, at, field, button, tab, bar } = await openAt("/chat")
	await userEvent.click(button)
	await expect.element(tab("Plan")).toBeVisible()
	await expect.element(tab("Chat")).toHaveFocus()
	await expect.element(field).not.toBeInTheDocument()
	await expect.element(view.getByRole("button", { name: "Add or ask" })).toBeVisible()
	await userEvent.click(tab("Plan"))
	await expect.poll(at).toBe("/plan")
	await expect.element(button).not.toBeInTheDocument()
	await expect.poll(() => bar().right).toBeCloseTo(390 - 20 - 66 - 12, 0)
})

test("Esc, the room's own tab and the thread put the composer back", async () => {
	const { view, at, field, button, tab } = await openAt("/chat")
	await userEvent.click(button)
	await userEvent.keyboard("{Escape}")
	await expect.element(button).toHaveFocus()
	await userEvent.click(button)
	await userEvent.click(tab("Chat"))
	await expect.element(field).toBeVisible()
	await userEvent.click(button)
	await expect.element(tab("Plan")).toBeVisible()
	await userEvent.click(view.getByRole("heading", { name: "Chat" }))
	await expect.element(field).toBeVisible()
	expect(at()).toBe("/chat")
})

test("while the field has focus the composer runs edge to edge", async () => {
	const { field, row } = await openAt("/chat")
	await userEvent.click(field)
	await expect.poll(() => row().left).toBeCloseTo(20, 0)
	;(field.element() as HTMLElement).blur()
	await expect.poll(() => row().left).toBeCloseTo(104, 0)
})

test("with letters at 150% a draft at rest keeps room for words; Attach comes with the focus", async () => {
	const { view, field } = await openAt("/chat", 268, 583)
	const attach = view.getByRole("button", { name: "Attach" })
	await userEvent.fill(field, "What can I cook with the leftover rice and two eggs?")
	await expect.element(attach).toBeVisible()
	;(field.element() as HTMLElement).blur()
	await expect.poll(() => getComputedStyle(attach.element()).opacity).toBe("0")
	await expect.poll(() => field.element().clientWidth).toBeGreaterThan(80)
	await userEvent.click(field)
	await userEvent.click(attach)
	await expect.element(page.getByText("Ask about a photo")).toBeVisible()
	await userEvent.keyboard("{Escape}")
	;(document.activeElement as HTMLElement).blur()
	await expect.poll(() => getComputedStyle(attach.element()).opacity).toBe("0")
	// Out of sight it is still a stop for the Tab key, and stands there while it has the focus.
	;(field.element() as HTMLElement).focus()
	await userEvent.keyboard("{Shift>}{Tab}{/Shift}")
	await expect.element(attach).toHaveFocus()
	await expect.poll(() => getComputedStyle(attach.element()).opacity).toBe("1")
})

test("on an iPhone, a tap on the field brings the keyboard and leaves the title where it is", async () => {
	onAnIPhone()
	const { field } = await openAt("/chat")
	await expect.element(field).toBeVisible()
	const focus = vi.spyOn(field.element() as HTMLElement, "focus")
	const tap = new Event("touchend", { bubbles: true, cancelable: true })
	field.element().dispatchEvent(tap)
	// Safari's own tap would scroll the page up to the field, which climbs onto the keyboard by itself.
	expect(tap.defaultPrevented).toBe(true)
	expect(focus).toHaveBeenCalledWith({ preventScroll: true })
	await expect.element(field).toHaveFocus()
})

/** An iPhone's keyboard: the page keeps its height, and what is on screen is `at` down inside it. At the
 *  very end of that Safari says the window is as short as what is on screen. */
function iPhoneKeyboard(tall: number) {
	const view = window.visualViewport as VisualViewport
	const full = window.innerHeight
	const height = vi.spyOn(view, "height", "get")
	const offset = vi.spyOn(view, "offsetTop", "get")
	const top = vi.spyOn(view, "pageTop", "get")
	const inner = vi.spyOn(window, "innerHeight", "get")
	return (at: number | null) => {
		inner.mockReturnValue(at === tall ? full - tall : full)
		top.mockReturnValue(window.scrollY + (at ?? 0))
		height.mockReturnValue(at === null ? full : full - tall)
		offset.mockReturnValue(at ?? 0)
		view.dispatchEvent(new Event("resize"))
	}
}

test("on an iPhone the title and the composer stay in sight wherever Safari moves the page", async () => {
	onAnIPhone()
	const { view, field, row } = await openAt("/chat")
	await expect.element(field).toBeVisible()
	const title = () =>
		(
			view.getByRole("heading", { name: "Chat" }).element().closest("header") as Element
		).getBoundingClientRect().top
	const long = document.documentElement.scrollHeight
	const keyboard = iPhoneKeyboard(300)
	keyboard(0)
	await expect.poll(() => row().bottom).toBeCloseTo(844 - 300 - 8, 0)
	expect(title()).toBeCloseTo(0, 0)
	keyboard(300)
	await expect.poll(() => row().bottom).toBeCloseTo(844 - 8, 0)
	expect(title()).toBeCloseTo(300, 0)
	// Nothing of the thread shows over the title, behind the clock.
	expect(document.elementFromPoint(195, 290)?.closest("[data-top-bar]")).not.toBeNull()
	// Safari makes the room itself: more of it in the page would be there twice.
	expect(document.documentElement.scrollHeight).toBe(long)
	keyboard(null)
	await expect.poll(title).toBeCloseTo(0, 0)
	await expect.poll(() => row().bottom).toBeCloseTo(844 - 8, 0)
})

test("on an iPhone a thread at its end goes on to show its newest message over the keyboard", async () => {
	onAnIPhone()
	const { field } = await openAt("/chat", 390, 600)
	await expect.element(field).toBeVisible()
	await expect.poll(() => window.scrollY).toBeGreaterThan(300)
	const keyboard = iPhoneKeyboard(300)
	const went: number[] = []
	const page = document.scrollingElement as HTMLElement
	const now = page.scrollTop
	Object.defineProperty(page, "scrollTop", {
		configurable: true,
		get: () => now,
		set: (to: number) => went.push(to),
	})
	try {
		keyboard(0)
		await expect.poll(() => went.at(-1)).toBeCloseTo(now + 300, -1)
	} finally {
		Reflect.deleteProperty(page, "scrollTop")
		keyboard(null)
	}
})

test("on an iPhone a page that moves up by itself keeps the newest message, a finger lets go of it", async () => {
	onAnIPhone()
	const { field } = await openAt("/chat", 390, 600)
	await expect.element(field).toBeVisible()
	const left = () => document.documentElement.scrollHeight - innerHeight - Math.round(scrollY)
	await expect.poll(() => window.scrollY).toBeGreaterThan(300)
	await standsStill()
	expect(left()).toBeLessThanOrEqual(1)
	const moveUp = async () => {
		scrollBy(0, -100)
		await new Promise((resolve) => setTimeout(resolve, 100))
		expect(left()).toBeGreaterThan(90)
		// Something in the thread changes size: a reply that goes on, the keyboard that goes.
		window.visualViewport?.dispatchEvent(new Event("resize"))
	}
	await moveUp()
	await expect.poll(left).toBeLessThanOrEqual(1)
	window.dispatchEvent(new Event("touchmove"))
	await moveUp()
	await new Promise((resolve) => setTimeout(resolve, 100))
	expect(left()).toBeGreaterThan(90)
})

test("on an iPhone a tap on the clock leaves the end, though no finger moved the page", async () => {
	onAnIPhone()
	const { view, field } = await openAt("/chat", 390, 440)
	await expect.element(field).toBeVisible()
	// Further than a window is tall.
	await expect.poll(() => window.scrollY).toBeGreaterThan(440)
	await standsStill()
	const newest = view.getByRole("button", { name: "Newest message" })
	const offered = () => newest.element().closest("[inert]") === null
	expect(offered()).toBe(false)
	scrollTo(0, 0)
	await expect.poll(offered).toBe(true)
	window.visualViewport?.dispatchEvent(new Event("resize"))
	await new Promise((resolve) => setTimeout(resolve, 100))
	expect(scrollY).toBe(0)
})

test("the composer stands on the keyboard, and comes down with it", async () => {
	const { field, row } = await openAt("/chat")
	await expect.element(field).toBeVisible()
	const view = window.visualViewport as VisualViewport
	const height = vi.spyOn(view, "height", "get").mockReturnValue(844 - 300)
	view.dispatchEvent(new Event("resize"))
	await expect.poll(() => row().bottom).toBeCloseTo(844 - 300 - 8, 0)
	height.mockRestore()
	view.dispatchEvent(new Event("resize"))
	await expect.poll(() => row().bottom).toBeCloseTo(844 - 8, 0)
})

test("what floats over the composer stays on it as the keyboard comes, the words grow, and it goes", async () => {
	const { field } = await openAt("/chat")
	await expect.element(field).toBeVisible()
	/** How far above the composer a thing that keeps `--chat-composer-clear` stands. */
	const probe = document.createElement("div")
	probe.style.cssText = "position: fixed; height: 0; bottom: var(--chat-composer-clear)"
	document.body.append(probe)
	const gap = () => {
		const dock = document.querySelector("[data-chat-dock]") as Element
		return Math.abs(dock.getBoundingClientRect().top - probe.getBoundingClientRect().bottom)
	}
	const view = window.visualViewport as VisualViewport
	try {
		await expect.poll(gap).toBeLessThan(1)
		const height = vi.spyOn(view, "height", "get").mockReturnValue(844 - 300)
		view.dispatchEvent(new Event("resize"))
		await expect.poll(gap).toBeLessThan(1)
		await userEvent.fill(field, "Three dinners\nfor the weekend\nand what they need")
		await expect.poll(gap).toBeLessThan(1)
		await userEvent.fill(field, "")
		height.mockRestore()
		view.dispatchEvent(new Event("resize"))
		await expect.poll(gap).toBeLessThan(1)
		// It has come all the way down again.
		await expect.poll(() => 844 - probe.getBoundingClientRect().bottom).toBeLessThan(100)
	} finally {
		probe.remove()
	}
})

test("a toast rests on the composer, and Newest message makes room above it", async () => {
	const { view } = await openAt("/chat", 390, 600)
	const toasts = createToaster()
	await render(<Toaster toaster={toasts} />)
	const newest = view.getByRole("button", { name: "Newest message" })
	// The thread opens at its end.
	await expect.poll(() => window.scrollY).toBeGreaterThan(300)
	window.scrollTo(0, 0)
	const shown = () => newest.element().closest("[inert]") === null
	await expect.poll(shown).toBe(true)
	const bottom = () => newest.element().getBoundingClientRect().bottom
	await expect.poll(() => newest.element().getAnimations().length).toBe(0)
	const rest = bottom()
	showToast({ message: "Rice moved to your pantry" }, toasts)
	// By its role: the announcement for screen readers says the same words.
	const toast = page.getByRole("listitem", { name: "Rice moved to your pantry" })
	await expect.element(toast).toBeVisible()
	await expect.poll(() => toast.element().getBoundingClientRect().top - bottom()).toBeGreaterThan(0)
	await expect.poll(bottom, { timeout: 6000 }).toBeCloseTo(rest, 0)
})

test("under reduced motion the row changes at once", async () => {
	await cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: "reduce" }],
	})
	const { field, row, button } = await openAt("/chat")
	await expect.element(button).toBeVisible()
	await userEvent.click(field)
	expect(row().left).toBeCloseTo(20, 0)
})
