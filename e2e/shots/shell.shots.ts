// The shell's review shots on the seeded lane (P1): the desktop frame with its sidebar on Plan, the
// ⌘K palette (open, then filtered), the + sheet over Library and Shopping (phone and desktop), Ask
// docked beside Library (desktop is 1440 wide, past the 1100 px dock), and the phone's tab capsule,
// at rest on Shopping and over scrolled Library content. Nothing here writes.
import { expect, type Page } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"

async function framed(page: Page) {
	await expect(page.locator("[data-shell=desktop], [data-shell=mobile]")).toBeVisible()
	await expect(page.locator("[aria-busy=true]")).toHaveCount(0)
}

async function planReady(page: Page) {
	await framed(page)
	await expect(page.getByRole("tab", { name: /Upcoming/ })).toBeVisible()
}

const libraryReady = async (page: Page) => {
	await framed(page)
	await page.getByText(/^Everything · \d+\+?$/).waitFor()
}

async function palette(page: Page) {
	await planReady(page)
	await page.keyboard.press("ControlOrMeta+k")
	const dialog = page.getByRole("dialog", { name: "Search and commands" })
	await expect(dialog).toBeVisible()
	return dialog
}

const plus =
	(room: "Library" | "Shopping", ready: (page: Page) => Promise<void>) => async (page: Page) => {
		await ready(page)
		await page.getByRole("button", { name: "Add or ask" }).first().click()
		const sheet = page.getByRole("dialog", { name: room })
		await expect(sheet.getByRole("textbox", { name: "Ask Buna" })).toBeVisible()
	}

export const shots: Shot[] = [
	{ name: "shell-desktop-plan", path: "/plan", only: "desktop", setup: planReady },
	{
		name: "shell-palette",
		path: "/plan",
		only: "desktop",
		setup: async (page) => {
			await palette(page)
		},
	},
	{
		name: "shell-palette-filtered",
		path: "/plan",
		only: "desktop",
		setup: async (page) => {
			const dialog = await palette(page)
			await page.keyboard.type("sho")
			await expect(dialog.getByRole("option").first()).toBeVisible()
		},
	},
	{ name: "shell-plus-library", path: "/library", setup: plus("Library", libraryReady) },
	{ name: "shell-plus-shopping", path: "/shopping", setup: plus("Shopping", framed) },
	{
		name: "shell-ask-docked",
		path: "/library?ask=1",
		only: "desktop",
		setup: async (page) => {
			await libraryReady(page)
			await expect(page.getByRole("complementary", { name: "Ask Buna" })).toBeVisible()
			await expect(page.getByRole("textbox", { name: "Ask Buna" })).toBeVisible()
		},
	},
	{
		name: "shell-tab-bar",
		path: "/shopping",
		only: "phone",
		setup: async (page) => {
			await framed(page)
			await expect(page.getByRole("navigation", { name: "Rooms" })).toBeVisible()
		},
	},
	{
		name: "shell-tab-bar-scrolled",
		path: "/library",
		only: "phone",
		setup: async (page) => {
			await libraryReady(page)
			await expect(page.getByRole("navigation", { name: "Rooms" })).toBeVisible()
			await page.mouse.move(195, 420)
			await page.mouse.wheel(0, 600)
			await page.waitForTimeout(400)
		},
	},
]
