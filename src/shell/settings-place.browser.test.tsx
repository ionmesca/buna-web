// Settings in the real app: its menu in the sidebar's place and the way back, the addresses its pages had
// before, and "Connect an agent", whose steps Back undoes one by one.
import "@/design-system/styles/app.css"
import { createMemoryHistory } from "@tanstack/react-router"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { cleanup, render } from "vitest-browser-react"
import { DemoApp } from "../../fixtures/household/demo-world"
import { shellPreferences } from "./preferences"

afterEach(async () => {
	await cleanup()
	shellPreferences.set({ folded: false })
	await page.viewport(414, 896)
})

async function openAt(path: string, width = 1440) {
	await page.viewport(width, 900)
	const history = createMemoryHistory({ initialEntries: [path] })
	await render(<DemoApp path={path} history={history} />)
	return { history, at: () => history.location.href }
}

const menu = page.getByRole("navigation", { name: "Settings pages" })
const rooms = page.getByRole("navigation", { name: "Rooms" })

test.each([
	["/settings/general", "/settings/you"],
	["/settings/keyboard", "/settings/you"],
	["/settings/preferences", "/settings/food"],
	["/settings/connected-apps", "/settings/agents"],
	["/settings/connected-apps?connect=codex", "/settings/agents?connect=codex"],
	["/settings/nowhere", "/settings"],
	// Nothing is sold on this one.
	["/settings/plan", "/settings"],
])("%s leads to %s", async (before, now) => {
	const { at } = await openAt(before)
	await expect.poll(at).toBe(now)
	await expect.element(menu).toBeVisible()
})

test("Settings' menu has the rooms' place, and the way back leads to the page it was opened from", async () => {
	const { at } = await openAt("/library?tab=collections")
	await expect.element(rooms).toBeVisible()
	await page.getByRole("button", { name: /, household menu$/ }).click()
	await page.getByRole("menuitem", { name: "Settings" }).click()
	await expect.element(menu).toBeVisible()
	await expect.element(rooms).not.toBeInTheDocument()
	await expect
		.element(menu.getByRole("link", { name: "You", exact: true }))
		.toHaveAttribute("aria-current", "page")
	// With the one safety rule Buna suggests in the demo.
	await menu.getByRole("link", { name: "Food 1" }).click()
	await expect.poll(at).toBe("/settings/food")
	await expect.element(page.getByRole("heading", { name: "Food", level: 1 })).toBeVisible()
	await page.getByRole("button", { name: "Leave Settings" }).click()
	await expect.poll(at).toBe("/library?tab=collections")
	await expect.element(rooms).toBeVisible()
	await expect.element(menu).not.toBeInTheDocument()
})

test("folded to icons, the menu and the way back still say their names", async () => {
	shellPreferences.set({ folded: true })
	const { at } = await openAt("/settings/account")
	await expect.element(menu.getByRole("link", { name: "Household" })).toBeVisible()
	// Account is a page of You's.
	await expect
		.element(menu.getByRole("link", { name: "You", exact: true }))
		.toHaveAttribute("aria-current", "page")
	expect(menu.element().textContent).toBe("")
	await page.getByRole("button", { name: "Leave Settings" }).click()
	await expect.poll(at).toBe("/plan")
})

test("each step of Connect an agent is one Back undoes, and its card has the menu beside it", async () => {
	const { history, at } = await openAt("/settings/agents")
	await page.getByRole("button", { name: "Connect an agent" }).click()
	await expect.poll(at).toBe("/settings/agents?connect=new")
	await page.getByRole("button", { name: "Claude", exact: true }).click()
	await expect.poll(at).toBe("/settings/agents?connect=claudeAI")
	await expect.element(page.getByRole("button", { name: "Copy address" })).toBeVisible()
	await expect.element(menu).toBeVisible()
	history.back()
	await expect.poll(at).toBe("/settings/agents?connect=new")
	await expect.element(page.getByRole("button", { name: "ChatGPT", exact: true })).toBeVisible()
	history.back()
	await expect.poll(at).toBe("/settings/agents")
	await expect
		.element(page.getByRole("button", { name: "ChatGPT", exact: true }))
		.not.toBeInTheDocument()
	await expect.element(page.getByRole("button", { name: "Connect an agent" })).toBeVisible()
})

test.each([
	["desktop", 1440],
	["phone", 390],
])("a closed panel stays closed: one Back leaves Agents (%s)", async (_frame, width) => {
	const { history, at } = await openAt("/settings/household", width)
	history.push("/settings/agents")
	const back = page.getByRole("button", { name: "Back", exact: true })
	const pick = async (agent: string) => {
		await page.getByRole("button", { name: agent, exact: true }).click()
		await expect.element(page.getByRole("button", { name: /^Copy/ }).first()).toBeVisible()
	}
	await page.getByRole("button", { name: "Connect an agent" }).click()
	await pick("Claude")
	await back.click()
	await expect.poll(at).toBe("/settings/agents?connect=new")
	await pick("ChatGPT")
	// Its own way out, twice as fast as anyone means it.
	await page.getByRole("button", { name: "Close" }).dblClick()
	await expect.poll(at).toBe("/settings/agents")
	await expect.element(page.getByRole("button", { name: "Connect an agent" })).toBeVisible()
	history.back()
	await expect.poll(at).toBe("/settings/household")
})

test("a link into the panel has nothing behind it, and closing it adds nothing", async () => {
	const { history, at } = await openAt("/settings/agents?connect=claudeAI")
	await page.getByRole("button", { name: "Back", exact: true }).click()
	await expect.poll(at).toBe("/settings/agents?connect=new")
	await page.getByRole("button", { name: "Close" }).click()
	await expect.poll(at).toBe("/settings/agents")
	expect(history.length).toBe(1)
})

test("on a phone Settings is a list of its pages, each a step into it and back", async () => {
	const { at } = await openAt("/shopping", 390)
	await page.getByRole("button", { name: "Account and settings" }).click()
	await page.getByRole("button", { name: "Settings", exact: true }).click()
	await expect.element(page.getByRole("link", { name: "Back to Shopping" })).toBeVisible()
	await page.getByRole("link", { name: "You", exact: true }).click()
	await page.getByRole("link", { name: /@/ }).click()
	await expect.poll(at).toBe("/settings/account")
	await page.getByRole("link", { name: "Back to You" }).click()
	await expect.poll(at).toBe("/settings/you")
	await page.getByRole("link", { name: "Back to Settings" }).click()
	await expect.poll(at).toBe("/settings")
	await page.getByRole("link", { name: "Back to Shopping" }).click()
	await expect.poll(at).toBe("/shopping")
	await userEvent.keyboard("{Escape}")
	await expect.element(rooms).toBeVisible()
})
