// Rooms drawn ahead: while one room is shown and the page is idle, the others are drawn hidden, so
// the first visit finds them there. Until shown, one asks the backend for nothing.
import "@/design-system/styles/app.css"
import { createMemoryHistory } from "@tanstack/react-router"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { DemoApp } from "../../fixtures/household/demo-world"

/** A room's own heading, hidden or not. */
const heading = (name: string) =>
	[...document.querySelectorAll("#main h1")].find((h1) => h1.textContent === name)
const hiddenRoom = (name: string) => heading(name)?.closest<HTMLElement>("[inert]") ?? null

test("the other rooms are drawn, hidden and out of reach, before they are visited", async () => {
	await page.viewport(390, 844)
	const history = createMemoryHistory({ initialEntries: ["/plan"] })
	await render(<DemoApp path="/plan" history={history} />)
	await expect.element(page.getByRole("heading", { name: "Plan", level: 1 })).toBeVisible()
	// Its code and each room wait for an idle moment, up to 2 s each on a busy machine (whenIdle).
	await expect.poll(() => hiddenRoom("Library"), { timeout: 10_000 }).toBeTruthy()
	await expect.poll(() => hiddenRoom("Shopping")).toBeTruthy()
	// Nothing was asked for them: with nothing remembered on this device, they have no rows yet.
	await new Promise((resolve) => setTimeout(resolve, 300))
	expect(hiddenRoom("Library")?.querySelector("article")).toBeNull()

	const drawn = heading("Library")
	await page
		.getByRole("link", { name: /^Library/ })
		.first()
		.click()
	await expect.element(page.getByRole("heading", { name: "Library", level: 1 })).toBeVisible()
	expect(heading("Library")).toBe(drawn)
	await expect.poll(() => document.querySelector("article:not([inert] *)")).toBeTruthy()
})

test("a page that is no room draws none ahead", async () => {
	await page.viewport(390, 844)
	const history = createMemoryHistory({ initialEntries: ["/settings"] })
	await render(<DemoApp path="/settings" history={history} />)
	await expect.element(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible()
	await new Promise((resolve) => setTimeout(resolve, 600))
	expect(heading("Library")).toBeUndefined()
	expect(heading("Plan")).toBeUndefined()
})
