// The last screen, from one open to the next: a room is pictured as it stands, the next open draws
// the picture before the app (public/last-screen.js), and the app takes over from it. The page here
// stands in for index.html: its address, its #root and its entry script.
import "@/design-system/styles/app.css"
import { createMemoryHistory } from "@tanstack/react-router"
import { afterEach, beforeEach, expect, onTestFinished, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { api, type Id } from "@/backend"
import type { FakeBackend } from "@/backend/fake"
import { DemoApp } from "../../fixtures/household/demo-world"
import { takeOverFromPicture } from "./last-screen"
import { shellPreferences } from "./preferences"

const testAddress = window.location.href
let entry: HTMLScriptElement
let root: HTMLElement | undefined

function newRoot() {
	root?.remove()
	root = document.createElement("div")
	root.id = "root"
	document.body.append(root)
}

beforeEach(async () => {
	await page.viewport(390, 844)
	localStorage.clear()
	sessionStorage.clear()
	entry = document.createElement("script")
	entry.type = "module"
	entry.src = "data:text/javascript,1"
	document.head.prepend(entry)
	newRoot()
})
afterEach(() => {
	document.getElementById("last-screen")?.remove()
	entry.remove()
	root?.remove()
	window.history.replaceState(null, "", testAddress)
})

async function openApp(path: string) {
	window.history.replaceState(null, "", path)
	const history = createMemoryHistory({ initialEntries: [path] })
	let backend: FakeBackend | undefined
	const keep = (fake: FakeBackend) => {
		backend = fake
	}
	const app = await render(<DemoApp path={path} history={history} arrange={keep} />, {
		container: document.getElementById("root") as HTMLElement,
	})
	return { ...app, fake: backend as unknown as FakeBackend, at: () => history.location.pathname }
}

/** What index.html does before the app: the picture it draws at this address, if any. */
async function drawPicture(path: string): Promise<HTMLElement | null> {
	document.getElementById("last-screen")?.remove()
	window.history.replaceState(null, "", path)
	await runEarly("last-screen.js")
	return document.getElementById("last-screen")
}

/** Runs one of index.html's own scripts. */
async function runEarly(file: string) {
	const script = document.createElement("script")
	script.src = `/${file}?${Math.random()}`
	const ran = new Promise((resolve, reject) => {
		script.onload = resolve
		script.onerror = reject
	})
	document.body.append(script)
	await ran
	script.remove()
}

/** Opens a room, waits until it can be pictured, and closes the app. */
async function leavePicture(path: string) {
	const app = await openApp(path)
	await expect.poll(() => drawPicture(path), { timeout: 8000 }).toBeTruthy()
	document.getElementById("last-screen")?.remove()
	return app
}

const mealOf = (part: ParentNode | null | undefined) =>
	part?.querySelector("[data-meal] a, [data-meal] button")?.textContent

test("the next open draws the room as it was left, and the app takes over in its place", async () => {
	const app = await leavePicture("/plan")
	const left = mealOf(document.getElementById("root"))
	expect(left).toBeTruthy()
	await app.unmount()
	newRoot()

	const picture = await drawPicture("/plan")
	expect(mealOf(picture)).toBe(left)
	expect(picture?.inert).toBe(true)
	expect(picture?.querySelector("#main")).toBeNull()

	takeOverFromPicture()
	expect(picture?.isConnected).toBe(true)
	await openApp("/plan")
	await expect.poll(() => picture?.isConnected).toBe(false)
	expect(mealOf(document.getElementById("root"))).toBe(left)
})

/** Presses the picture's Library tab: the touch lands on `under`, which is what is drawn beneath. */
function tapLibrary(picture: HTMLElement | null, under: Element) {
	const tab = picture?.querySelector('a[href="/library"]')?.getBoundingClientRect()
	const at = { clientX: (tab?.x ?? 0) + 10, clientY: (tab?.y ?? 0) + 10, bubbles: true }
	under.dispatchEvent(new PointerEvent("pointerdown", at))
	under.dispatchEvent(new PointerEvent("pointerup", at))
}

/** Something the app draws before its first room. */
function drawEarly(tag: "main" | "button") {
	const part = document.createElement(tag)
	part.setAttribute("aria-busy", "true")
	document.body.append(part)
	return part
}

test("a tap made on the picture is made again once the app is there", async () => {
	await (await leavePicture("/plan")).unmount()
	newRoot()
	const picture = await drawPicture("/plan")
	takeOverFromPicture()
	const splash = drawEarly("main") // what the app shows while it starts
	tapLibrary(picture, splash)
	splash.remove()
	const app = await openApp("/plan")
	await expect.poll(app.at).toBe("/library")
	await expect.element(page.getByRole("heading", { name: "Library", level: 1 })).toBeVisible()
})

for (const [why, between] of [
	["the app's own button had the next one", () => drawEarly("button")],
	["the picture went before the app came", () => null],
] as const)
	test(`a tap on the picture is not made again when ${why}`, async () => {
		await (await leavePicture("/plan")).unmount()
		newRoot()
		const picture = await drawPicture("/plan")
		takeOverFromPicture()
		tapLibrary(picture, document.body)
		const button = between()
		if (button) tapLibrary(picture, button)
		else picture?.remove()
		button?.remove()
		const app = await openApp("/plan")
		await expect.element(page.getByRole("heading", { name: "Plan", level: 1 })).toBeVisible()
		await new Promise((resolve) => setTimeout(resolve, 500))
		expect(app.at()).toBe("/plan")
	})

test("no picture where the app would draw something else", async () => {
	await leavePicture("/plan")
	expect(await drawPicture("/")).toBeTruthy() // leads to the Plan
	expect(await drawPicture("/library")).toBeNull()
	expect(await drawPicture("/plan?tab=history")).toBeNull()

	await page.viewport(500, 844)
	expect(await drawPicture("/plan")).toBeNull()
	await page.viewport(390, 844)

	const today = Date.prototype.toDateString
	Date.prototype.toDateString = () => "tomorrow"
	expect(await drawPicture("/plan")).toBeNull()
	Date.prototype.toDateString = today

	const updated = document.createElement("script")
	updated.type = "module"
	updated.src = "data:text/javascript,2"
	document.head.prepend(updated)
	expect(await drawPicture("/plan")).toBeNull()
	updated.remove()
	expect(await drawPicture("/plan")).toBeTruthy()
})

test("a room changed and left at once is not shown as it was before the change", async () => {
	await leavePicture("/shopping")
	const tick = document.querySelector<HTMLElement>("#root [data-list-item] [aria-pressed]")
	tick?.click()
	await expect.poll(() => tick?.getAttribute("aria-pressed")).toBe("true")
	await page.getByRole("link", { name: /^Plan/ }).first().click()
	await expect.element(page.getByRole("heading", { name: "Plan", level: 1 })).toBeVisible()
	await expect.poll(() => drawPicture("/shopping")).toBeNull()
})

test("a page left scrolled is not reopened on a picture of its top; back at the top, it is", async () => {
	await leavePicture("/library")
	const hide = () => {
		Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true })
		document.dispatchEvent(new Event("visibilitychange"))
		Reflect.deleteProperty(document, "visibilityState")
	}
	window.scrollTo(0, 400)
	await expect.poll(() => window.scrollY).toBe(400)
	hide()
	expect(await drawPicture("/library")).toBeNull()
	window.scrollTo(0, 0)
	hide()
	expect(await drawPicture("/library")).toBeTruthy()
})

test("a room whose data changes while another is open is not shown as it was", async () => {
	const { fake } = await leavePicture("/shopping")
	const toPlan = page.getByRole("link", { name: /^Plan/ }).first()
	await toPlan.click()
	await expect.element(page.getByRole("heading", { name: "Plan", level: 1 })).toBeVisible()
	expect(await drawPicture("/shopping")).toBeTruthy()
	document.getElementById("last-screen")?.remove()

	const listId = fake.db.all("shoppingLists")[0]?._id as Id<"shoppingLists">
	await fake.client.mutation(api.shoppingItems.addItem, {
		listId,
		name: "Saffron",
		category: "produce",
	})
	await expect.poll(() => drawPicture("/shopping")).toBeNull()
	document.getElementById("last-screen")?.remove()

	// Come back to, it is pictured again, with the change.
	await page
		.getByRole("link", { name: /^Shopping/ })
		.first()
		.click()
	await expect
		.poll(async () => (await drawPicture("/shopping"))?.textContent, { timeout: 8000 })
		.toContain("Saffron")
})

test("the empty page before the app takes the theme chosen on this device", async () => {
	const { theme } = document.documentElement.dataset
	onTestFinished(() => {
		if (theme) document.documentElement.dataset.theme = theme
		else delete document.documentElement.dataset.theme
	})
	delete document.documentElement.dataset.theme
	await runEarly("theme.js")
	expect(document.documentElement.dataset.theme).toBeUndefined()

	shellPreferences.set({ theme: "dark" })
	delete document.documentElement.dataset.theme
	await runEarly("theme.js")
	expect(document.documentElement.dataset.theme).toBe("dark")
	shellPreferences.set({ theme: "system" })
})
