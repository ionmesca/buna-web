// Plan ahead without the assistant: the ways to connect an agent or add a meal, then the words to send
// the one connected, kept from the clipboard's refusals too.
import "../design-system/styles/app.css"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { createSettingsWorld } from "../../fixtures/household/settings-world"
import { PlanAheadSheet } from "./PlanAheadSheet"
import { shellUi } from "./ui-store"

let clipboard: string[] = []
let refuses = false

beforeEach(() => {
	clipboard = []
	refuses = false
	vi.spyOn(navigator.clipboard, "writeText").mockImplementation(async (text) => {
		if (refuses) throw new Error("no")
		clipboard.push(text)
	})
})
afterEach(() => {
	shellUi.closeAll()
	vi.restoreAllMocks()
})

test("Plan ahead: connect an agent or add a meal, then the words to send the one connected", async () => {
	const world = createSettingsWorld()
	await render(
		<world.Providers>
			<PlanAheadSheet />
		</world.Providers>,
	)
	shellUi.openPlanAhead(null)
	const sheet = page.getByRole("dialog")
	await expect.element(sheet.getByRole("button", { name: "Add a meal" })).toBeVisible()
	await sheet.getByRole("button", { name: "Connect your own agent" }).click()
	await vi.waitFor(() => expect(world.navigations.join()).toContain("/settings/agents"))
	await expect.element(sheet).not.toBeInTheDocument()

	shellUi.openPlanAhead({ name: "Claude Code", request: "Plan our dinners." })
	await expect.element(sheet.getByText("Send this to Claude Code.")).toBeVisible()
	await sheet.getByRole("button", { name: "Copy" }).click()
	expect(clipboard).toEqual(["Plan our dinners."])
	await expect.element(sheet).not.toBeInTheDocument()
})

test("where the clipboard API is missing, the older copy command takes the words", async () => {
	refuses = true
	const copied: string[] = []
	vi.spyOn(document, "execCommand").mockImplementation(() => {
		copied.push((document.activeElement as HTMLTextAreaElement).value)
		return true
	})
	const world = createSettingsWorld()
	await render(
		<world.Providers>
			<PlanAheadSheet />
		</world.Providers>,
	)
	shellUi.openPlanAhead({ name: "Codex", request: "Plan our dinners." })
	await page.getByRole("dialog").getByRole("button", { name: "Copy" }).click()
	await vi.waitFor(() => expect(copied).toEqual(["Plan our dinners."]))
})
