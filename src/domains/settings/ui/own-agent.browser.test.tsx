// Agents on a Buna without the assistant: the person's own agent connects with a key, whose
// setup they copy whole while the screen shows it masked.
import "../../../design-system/styles/app.css"
import { useState } from "react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { createSettingsWorld } from "../../../../fixtures/household/settings-world"
import { AgentsSection } from "./AgentsSection"

vi.mock("@/backend", async (original) => ({
	...(await original<typeof import("@/backend")>()),
	useAssistant: () => false,
	assistantAvailable: () => false,
}))

let clipboard: string[] = []

beforeEach(async () => {
	clipboard = []
	vi.spyOn(navigator.clipboard, "writeText").mockImplementation(async (text) => {
		clipboard.push(text)
	})
	await page.viewport(1280, 900)
})
afterEach(() => vi.restoreAllMocks())

function Agents() {
	const [connect, setConnect] = useState<string | undefined>("new")
	return <AgentsSection connect={connect} onConnect={setConnect} />
}

test("a key is made for the agent picked, with full access, and copied in its setup", async () => {
	const world = createSettingsWorld()
	const screen = await render(
		<world.Providers>
			<Agents />
		</world.Providers>,
	)
	await expect.element(screen.getByRole("button", { name: "Codex" })).toBeVisible()
	await expect
		.element(screen.getByRole("button", { name: /Create manual token/ }))
		.not.toBeInTheDocument()
	await screen.getByRole("button", { name: "Codex" }).click()
	const sheet = page.getByRole("dialog", { name: /key/i })
	await expect.element(sheet.getByLabelText("Name")).toHaveValue("Codex")
	await sheet.getByRole("button", { name: "Create key" }).click()
	await expect.element(sheet.getByText(/^Add this to ~\/\.codex\/config\.toml/)).toBeVisible()
	await sheet.getByRole("button", { name: "Copy" }).click()
	const key = /Bearer (\w+)/.exec(clipboard[0] ?? "")?.[1] ?? ""
	expect(clipboard[0]).toMatch(/^\[mcp_servers\.buna\]\nurl = ".+\/mcp"\n/)
	expect(key).toMatch(/^buna_/)
	expect(document.body.textContent).not.toContain(key)
	// A clipboard that refuses leaves the screen to copy from, so then the key is on it.
	vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("no"))
	vi.spyOn(document, "execCommand").mockReturnValue(false)
	await sheet.getByRole("button", { name: "Copy" }).click()
	await vi.waitFor(() => expect(sheet.element().textContent).toContain(key))
	await sheet.getByRole("button", { name: "Done" }).click()
	await expect.element(sheet).not.toBeInTheDocument()
	await expect.element(screen.getByRole("button", { name: "Connect an agent" })).toHaveFocus()
	const made = world.fake.db.all("bearerTokens").find((row) => row.label === "Codex")
	expect(made).toMatchObject({ tokenClass: "full" })
})
