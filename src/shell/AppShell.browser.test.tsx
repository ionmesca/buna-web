// The frame follows the page the router is drawing, not the one it is loading. Leaving Cook (a
// cover) for a framed room keeps Cook on screen until the room is ready; had the frame changed at
// once, Cook would have been drawn again inside it, and a page that writes its address on arrival
// (Cook's step) would have taken the person straight back.
import "@/design-system/styles/app.css"
import {
	type AnyRouter,
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router"
import { useEffect } from "react"
import { afterEach, expect, test, vi } from "vitest"
import { cdp, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner, type Runner } from "@/actions"
import { type AuthPort, BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend } from "@/backend/fake"
import { createFakeVoice } from "@/backend/fake/voice"
import { observeConnection } from "@/backend/query"
import { loadVoiceAdapters } from "@/backend/voice-live"
import { createScreenContext, ScreenContextProvider, type ScreenContextStore } from "@/context"
import { showToast, Toaster } from "@/design-system/components/Toast"
import { AskContent, ChatScope, PlusAskField } from "@/domains/chat"
import { VoiceHost } from "@/domains/voice"
import { chatWorld } from "../../fixtures/household/chat-world"
import { AppShell } from "./AppShell"
import { shellActions } from "./actions"
import { shellPreferences } from "./preferences"
import type { ShellSlots } from "./slots"
import { PassThroughGate, ShellSlotsProvider } from "./slots-context"
import { shellUi } from "./ui-store"

afterEach(async () => {
	vi.unstubAllEnvs()
	vi.unstubAllGlobals()
	localStorage.clear()
	shellUi.reset()
	document.documentElement.removeAttribute("data-theme")
	await cdp().send("Emulation.setEmulatedMedia", { features: [] })
	await page.viewport(414, 896)
})

function renderShell(
	router: AnyRouter,
	{
		runtime,
		screen,
		runner,
	}: { runtime: BackendRuntime; screen: ScreenContextStore; runner: Runner },
	slots: ShellSlots = { SessionGate: PassThroughGate },
) {
	return render(
		<BackendProvider runtime={runtime}>
			<ScreenContextProvider store={screen}>
				<ActionsProvider runner={runner}>
					<ShellSlotsProvider slots={slots}>
						<RouterProvider router={router} />
					</ShellSlotsProvider>
				</ActionsProvider>
			</ScreenContextProvider>
		</BackendProvider>,
	)
}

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

test("a message still up leaves the phone's + panel in the clear", async () => {
	const view = await phoneShell("light")
	await render(<Toaster />)
	await expect.poll(() => document.querySelector("[data-slot=toast-region]")).toBeTruthy()
	showToast({ message: "Added to Want to Try", actionLabel: "Undo", onAction: () => {} })
	await expect.element(page.getByRole("listitem", { name: "Added to Want to Try" })).toBeVisible()
	shellUi.open("plus", true)
	await expect.element(view.getByRole("textbox", { name: "Ask Buna" })).toBeVisible()
	const box = (part: string) => document.querySelector(part)?.getBoundingClientRect() as DOMRect
	await expect
		.poll(() => box("[data-slot=toast]").bottom)
		.toBeLessThanOrEqual(box("[data-shell=plus]").top)
	shellUi.close("plus")
})

test("a long draft keeps the Ask bar's corners, and the ✕ at its foot", async () => {
	const view = await phoneShell("light")
	shellUi.open("plus", true)
	const field = view.getByRole("textbox", { name: "Ask Buna" })
	const bar = () => field.element().closest(".material-chrome") as HTMLElement
	const close = () => view.getByRole("button", { name: "Close" }).element().getBoundingClientRect()
	await expect.element(field).toBeVisible()
	await expect.poll(() => bar().getBoundingClientRect().height).toBeCloseTo(66, 0)
	await userEvent.fill(field, "one\ntwo\nthree\nfour\nfive")
	await expect.poll(() => bar().getBoundingClientRect().height).toBeGreaterThan(120)
	expect(getComputedStyle(bar()).borderRadius).toBe("33px")
	await expect.poll(() => close().bottom - bar().getBoundingClientRect().bottom).toBeCloseTo(0, 0)
	await userEvent.fill(field, "")
})

test("on an iPhone, a tap on the + panel's Ask field lifts the panel and leaves the page alone", async () => {
	const phone = vi.spyOn(navigator, "platform", "get").mockReturnValue("iPhone")
	const viewport = window.visualViewport as VisualViewport
	try {
		const view = await phoneShell("light")
		shellUi.open("plus", true)
		const field = view.getByRole("textbox", { name: "Ask Buna" })
		await expect.element(field).toBeVisible()
		const focus = vi.spyOn(field.element() as HTMLTextAreaElement, "focus")
		const tap = new Event("touchend", { bubbles: true, cancelable: true })
		field.element().dispatchEvent(tap)
		// Safari's own tap would scroll the page behind to the field.
		expect(tap.defaultPrevented).toBe(true)
		expect(focus).toHaveBeenCalledWith({ preventScroll: true })
		await expect.element(field).toHaveFocus()
		Object.defineProperty(viewport, "height", { configurable: true, value: 500 })
		viewport.dispatchEvent(new Event("resize"))
		const bar = field.element().closest(".material-chrome") as HTMLElement
		await expect.poll(() => bar.getBoundingClientRect().bottom).toBeLessThanOrEqual(500)
		expect(bar.getBoundingClientRect().bottom).toBeGreaterThan(480)
		// The keyboard is up: the next tap only moves the caret, which is Safari's to do.
		const again = new Event("touchend", { bubbles: true, cancelable: true })
		field.element().dispatchEvent(again)
		expect(again.defaultPrevented).toBe(false)
	} finally {
		Reflect.deleteProperty(viewport, "height")
		phone.mockRestore()
		shellUi.close("plus")
	}
})

for (const theme of ["light", "dark"] as const) {
	test(`the phone Ask field shows its focus line for the Tab key, not for a tap (${theme})`, async () => {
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
		expect(shadow()).not.toContain("1.5px")
		await userEvent.tab()
		await userEvent.tab({ shift: true })
		await expect.element(field).toHaveFocus()
		await expect.poll(shadow).toContain("1.5px")
		expect(shadow()).toContain("inset")
		await userEvent.tab()
		await expect.poll(shadow).not.toContain("1.5px")
	})

	test(`the phone tab capsule and gaps go solid under reduced transparency (${theme})`, async () => {
		const view = await phoneShell(theme)
		const tabs = view.getByRole("navigation", { name: "Rooms" }).element()
		const plus = view.getByRole("button", { name: "Add or ask" }).element()
		const edge = document.querySelector("[data-shell='edge-dissolve']")
		if (!edge) throw new Error("No edge dissolve")
		expect(getComputedStyle(tabs).backdropFilter).not.toBe("none")
		const closed = /^linear-gradient\(to top, rgb\([^)]*\) 74px, .* 74px\)$/
		expect(getComputedStyle(edge).maskImage).not.toMatch(closed)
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
		// The solid ground reaches 74 px: the bar's 8 px inset plus its 66 px height,
		// including the space between the tabs and the detached + circle.
		expect(getComputedStyle(edge).maskImage).toMatch(closed)
	})
}

test("the sidebar + names the key that opens it, only while single keys work", async () => {
	const view = await phoneShell("light")
	await page.viewport(1440, 900)
	const plus = view.getByRole("button", { name: "Add or ask" })
	await expect.element(plus).toHaveAttribute("aria-keyshortcuts", "C")
	shellPreferences.set({ singleKeys: false })
	await expect.element(plus).not.toHaveAttribute("aria-keyshortcuts")
	shellPreferences.set({ singleKeys: true })
})

/** What the frame says of the page on screen: a cover has none, Cook a phone without its bar. */
const chrome = () => document.querySelector<HTMLElement>("[data-shell]")?.dataset.chrome

test.each([
	["a cover", "edit", null],
	["Cook", "cook", "away"],
] as const)(
	"leaving %s keeps it drawn once, as it was framed, until the next page is ready",
	async (_, over, framed) => {
		await page.viewport(390, 844)
		const asFramed = () =>
			framed ? chrome() === framed : document.querySelector("[data-shell]") === null
		const fake = createFakeBackend()
		const session = { status: "signedOut" }
		const signedOut: AuthPort = {
			getSnapshot: () => session,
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

		let mounts = 0
		function Over() {
			useEffect(() => {
				mounts += 1
			}, [])
			return <h1>Over</h1>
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
		const leaving = createRoute({
			getParentRoute: () => root,
			path: `/recipes/$recipeId/${over}`,
			component: Over,
		})
		const shopping = createRoute({
			getParentRoute: () => root,
			path: "/shopping",
			// Stands in for the room's chunk on its way.
			loader: () => shoppingReady,
			component: () => <h1>Shopping</h1>,
		})
		const router = createRouter({
			routeTree: root.addChildren([leaving, shopping]),
			history: createMemoryHistory({ initialEntries: [`/recipes/r1/${over}`] }),
		})

		const view = await renderShell(router, { runtime, screen, runner })
		await expect.element(view.getByRole("heading", { name: "Over" })).toBeVisible()
		expect(asFramed()).toBe(true)
		expect(mounts).toBe(1)

		void router.navigate({ to: "/shopping" })
		await expect.poll(() => router.state.location.pathname).toBe("/shopping")
		await new Promise((settle) => setTimeout(settle, 50))
		// Still the page being left, framed as it was, never drawn a second time.
		await expect.element(view.getByRole("heading", { name: "Over" })).toBeVisible()
		expect(asFramed()).toBe(true)
		expect(mounts).toBe(1)

		ready()
		await expect.element(view.getByRole("heading", { name: "Shopping" })).toBeVisible()
		await expect.poll(() => document.querySelector("[data-shell]")).not.toBeNull()
		expect(chrome()).toBeUndefined()
		expect(router.state.location.pathname).toBe("/shopping")
	},
)

async function dockedAsk(height: number) {
	await page.viewport(1440, height)
	localStorage.clear()
	const world = chatWorld()
	// Use the existing voice seam's fake pair: the pill is real, with no microphone or model.
	const voice = createFakeVoice({ autoStart: true })
	vi.stubEnv("VITE_FAKE_BACKEND", "1")
	vi.stubGlobal("__bunaVoice", voice)
	vi.stubGlobal("BUNA_CONFIG", { voice: "on", convexUrl: "http://127.0.0.1:3210" })
	localStorage.setItem("buna.voice.consent.acceptedAt", String(world.runtime.clock.now()))
	expect(await loadVoiceAdapters({ mode: "fake", backend: { client: world.fake.client } })).toBe(
		voice,
	)
	const session = world.fake.db.all("agentSessions").find((row) => !row.filedAt)
	expect(session).toBeDefined()
	// Enough saved replies to overflow the thread even in the normal desktop window.
	for (let i = 0; i < 16; i++) {
		world.fake.db.insert("agentChatMessages", {
			sessionId: session?._id,
			role: "assistant",
			content: `Meal idea ${i + 1}: roasted vegetables with lentils and a lemon dressing.`,
			createdAt: world.runtime.clock.now() - 1000 + i,
			appliedActions: [],
			results: [],
		})
	}
	const root = createRootRoute({
		component: () => (
			<AppShell>
				<Outlet />
			</AppShell>
		),
	})
	const plan = createRoute({
		getParentRoute: () => root,
		path: "/plan",
		component: () => <h1>Plan</h1>,
	})
	const router = createRouter({
		routeTree: root.addChildren([plan]),
		history: createMemoryHistory({ initialEntries: ["/plan?ask=1"] }),
	})
	await renderShell(router, world, {
		SessionGate: PassThroughGate,
		AskContent,
		ChatScope,
		VoiceHost,
	})
	await world.settle()
	await expect
		.poll(async () => (await world.runner.run("talk_to_buna", {}, { source: "pointer" })).ok)
		.toBe(true)
	await expect.element(page.getByText("Listening…", { exact: true })).toBeVisible()
	const field = page.getByRole("textbox", { name: "Ask Buna" })
	await userEvent.fill(field, "one\ntwo\nthree\nfour\nfive")
	await expect.element(field).toHaveValue("one\ntwo\nthree\nfour\nfive")
	// Asked again rather than awaited: an animation that another one replaces never finishes.
	await expect
		.poll(
			() =>
				document
					.getAnimations()
					.filter(
						(animation) => animation.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY,
					).length,
			{ timeout: 5000 },
		)
		.toBe(0)
	const panel = page.getByRole("complementary", { name: "Ask Buna" }).element() as HTMLElement
	const desktop = document.querySelector<HTMLElement>('[data-shell="desktop"]') as HTMLElement
	expect(getComputedStyle(panel).position, "the panel is docked, not floating").toBe("static")
	expect(desktop.getBoundingClientRect().height).toBe(height)
	return { panel, desktop, field }
}

test("in a short desktop window, Tab reaches Send without scrolling the clipped frame", async () => {
	const { panel, desktop, field } = await dockedAsk(180)
	panel.scrollTop = 0
	;(field.element() as HTMLElement).focus()
	await expect.element(field).toHaveFocus()
	expect(desktop.scrollTop).toBe(0)
	expect(desktop.scrollLeft).toBe(0)
	await userEvent.keyboard("{Tab}")
	const send = page.getByRole("button", { name: "Send", exact: true })
	await expect.element(send).toHaveFocus()
	const rect = send.element().getBoundingClientRect()
	expect(rect.top).toBeGreaterThanOrEqual(0)
	expect(
		rect.bottom,
		"all of Send must be inside the viewport after keyboard focus",
	).toBeLessThanOrEqual(window.innerHeight)
	expect(rect.left).toBeGreaterThanOrEqual(0)
	expect(rect.right).toBeLessThanOrEqual(window.innerWidth)
	// A document scroll can put Send's box inside the viewport while the frame still clips it.
	expect(rect.bottom, "Send must also clear the desktop frame's clipped edge").toBeLessThanOrEqual(
		desktop.getBoundingClientRect().bottom,
	)
	expect(
		send
			.element()
			.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)),
		"Send is visible at its centre, not hidden by a clipping ancestor",
	).toBe(true)
	expect(panel.scrollTop, "the panel reveals its composer").toBeGreaterThan(0)
	expect(desktop.scrollTop).toBe(0)
	expect(desktop.scrollLeft).toBe(0)
})

test("at a normal desktop height, the thread scrolls and the Ask panel fits without scrolling", async () => {
	const { panel, desktop } = await dockedAsk(900)
	const thread = page.getByRole("list", { name: "Conversation" }).element()
		.parentElement as HTMLElement
	expect(panel.scrollHeight).toBeLessThanOrEqual(panel.clientHeight)
	expect(panel.scrollTop).toBe(0)
	expect(thread.scrollHeight).toBeGreaterThan(thread.clientHeight)
	thread.scrollTop = 0
	thread.scrollTop = 120
	await expect.poll(() => thread.scrollTop).toBe(120)
	expect(panel.scrollTop).toBe(0)
	expect(desktop.scrollTop).toBe(0)
	expect(desktop.scrollLeft).toBe(0)
})
