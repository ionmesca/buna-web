// Agents in a real browser on the fake world: what is connected and its way out, "Connect an agent" in the
// card and in a sheet, the moment one comes in, and manual tokens, shown once and never on screen. A Buna
// whose agents connect with a key is in own-agent.browser.test.tsx.
import "../../../design-system/styles/app.css"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { type Locator, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { api } from "@/backend"
import { createSettingsWorld } from "../../../../fixtures/household/settings-world"
import { AgentsSection } from "./AgentsSection"
import type { SideCard } from "./ConnectPanel"

const ADDRESS = "https://api.example.org/mcp"
let clipboard: string[] = []

beforeEach(async () => {
	clipboard = []
	vi.spyOn(navigator.clipboard, "writeText").mockImplementation(async (text) => {
		clipboard.push(text)
	})
	await page.viewport(1280, 900)
})
afterEach(() => vi.restoreAllMocks())

/** The shell's card, as far as this needs one. */
const Beside: SideCard = ({ title, onBack, onClose, children }) => (
	<aside aria-label={title}>
		{onBack ? (
			<button type="button" onClick={onBack}>
				Back
			</button>
		) : null}
		{onClose ? (
			<button type="button" onClick={onClose}>
				Close
			</button>
		) : null}
		{children as ReactNode}
	</aside>
)

type World = ReturnType<typeof createSettingsWorld>

async function open({
	card = true,
	start,
	before,
}: {
	card?: boolean
	start?: string
	/** Seeds more before the first render (direct db writes don't wake live queries). */
	before?: (world: World) => void
} = {}) {
	const world = createSettingsWorld()
	before?.(world)
	const steps: (string | undefined)[] = []
	function Room() {
		const [connect, setConnect] = useState(start)
		return (
			<AgentsSection
				connect={connect}
				onConnect={(next) => {
					steps.push(next)
					setConnect(next)
				}}
				{...(card ? { Card: Beside } : {})}
			/>
		)
	}
	const screen = await render(
		<world.Providers>
			<Room />
		</world.Providers>,
	)
	return { world, screen, steps }
}

const none = (world: World) => {
	for (const token of world.fake.db.all("bearerTokens")) world.fake.db.delete(token._id as never)
}

/** An agent asked for access and was allowed: its token is there, with what the backend can say about it. */
function comesIn(
	world: World,
	label: string,
	known: { provenHost?: string; onThisComputer?: true } = {},
) {
	world.fake.db.insert("bearerTokens", {
		userId: world.seeded.userIds.ana,
		householdId: world.seeded.householdId,
		label,
		tokenClass: "full",
		tokenPrefix: "buna_new",
		createdAt: Date.now(),
		...known,
	})
	world.fake.refresh()
}

const connectButton = () => page.getByRole("button", { name: "Connect an agent" })
const panel = (name = "Connect an agent") => page.getByRole("complementary", { name })

test("an agent's steps open beside the page with one thing to copy; Back leads to the agents, Close to the button", async () => {
	const { steps } = await open()
	await connectButton().click()
	await expect.element(panel().getByRole("group", { name: "Connect an agent" })).toHaveFocus()
	await panel().getByRole("button", { name: "Claude", exact: true }).click()
	await expect.element(panel("Claude").getByText(ADDRESS)).toBeVisible()
	await expect.element(panel("Claude").getByRole("group", { name: "Claude" })).toHaveFocus()
	await panel("Claude").getByRole("button", { name: "Copy address" }).click()
	expect(clipboard).toEqual([ADDRESS])
	await panel("Claude").getByRole("button", { name: "Copy a message for Claude" }).click()
	expect(clipboard[1]).toContain(`URL: ${ADDRESS}`)
	// What the message says is what is copied; the screen doesn't repeat it.
	expect(document.body.textContent).not.toContain("URL:")
	await panel("Claude").getByRole("button", { name: "Back" }).click()
	await panel().getByRole("button", { name: "Close" }).click()
	await expect.element(panel()).not.toBeInTheDocument()
	await expect.element(connectButton()).toHaveFocus()
	expect(steps).toEqual(["new", "claudeAI", "new", undefined])
})

test("a coding agent gets its command", async () => {
	await open({ start: "claudeCode" })
	await panel("Claude Code").getByRole("button", { name: "Copy command" }).click()
	expect(clipboard).toEqual([`claude mcp add --transport http --scope user buna ${ADDRESS}`])
})

test("an address that names no agent opens the list of them", async () => {
	await open({ start: "somebody" })
	await expect.element(panel().getByRole("button", { name: "ChatGPT" })).toBeVisible()
})

test("without room for the card it is a sheet, with the same steps back", async () => {
	await page.viewport(390, 844)
	const { steps } = await open({ card: false })
	await connectButton().click()
	await page.getByRole("dialog").getByRole("button", { name: "Codex" }).click()
	const sheet = page.getByRole("dialog", { name: "Codex" })
	await sheet.getByRole("button", { name: "Copy command" }).click()
	expect(clipboard[0]).toContain(`codex mcp add buna --url ${ADDRESS}`)
	await sheet.getByRole("button", { name: "Back" }).click()
	await expect.element(page.getByRole("dialog", { name: "Connect an agent" })).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.element(page.getByRole("dialog")).not.toBeInTheDocument()
	expect(steps).toEqual(["new", "codex", "new", undefined])
	await expect.element(connectButton()).toHaveFocus()
})

test("with none connected the agents rest beside the page, in place of the button", async () => {
	const { screen, steps } = await open({ before: none })
	await expect.element(screen.getByText("No agents yet")).toBeVisible()
	await expect.element(panel().getByRole("button", { name: "ChatGPT" })).toBeVisible()
	await expect.element(connectButton()).not.toBeInTheDocument()
	await expect.element(panel().getByRole("button", { name: "Close" })).not.toBeInTheDocument()
	expect(document.activeElement).toBe(document.body)
	await panel().getByRole("button", { name: "ChatGPT" }).click()
	await expect.element(panel("ChatGPT")).toBeVisible()
	// Back to the agents as they rest, not to a list that could be closed.
	await panel("ChatGPT").getByRole("button", { name: "Back" }).click()
	await expect.element(panel().getByRole("button", { name: "Grok" })).toBeVisible()
	expect(steps).toEqual(["chatgpt", undefined])
	await screen.unmount()

	await open({ before: none, card: false })
	await expect.element(connectButton()).toBeVisible()
})

test("once it is allowed, the panel says so, and Done shows it on the page", async () => {
	const { world, screen } = await open({ start: "claudeAI" })
	await expect.element(panel("Claude")).toBeVisible()
	comesIn(world, "Claude")
	await expect.element(panel().getByText("Claude is connected")).toBeVisible()
	await panel().getByRole("button", { name: "Done" }).click()
	await expect.element(panel()).not.toBeInTheDocument()
	const connected = screen.getByRole("region", { name: "Connected" })
	await expect
		.element(connected.getByRole("button", { name: "Claude, buna_new… options" }))
		.toBeVisible()
	// The next time it opens on the agents, not on what came in before.
	await connectButton().click()
	await expect.element(panel().getByRole("button", { name: "Grok" })).toBeVisible()
})

const pictureBeside = (options: Locator) =>
	options.element().parentElement?.querySelector("img")?.getAttribute("src")

test.each([
	["its site is proven", "chatgpt.com", true],
	["only its name says who it is", undefined, false],
	["its site is somebody else's", "chatgpt.com.example", false],
])("a connected agent's logo: %s", async (_why, provenHost, logo) => {
	await open({ before: (world) => comesIn(world, "ChatGPT", { provenHost }) })
	const options = page.getByRole("button", { name: "ChatGPT, buna_new… options" })
	await expect.element(options).toBeVisible()
	expect(pictureBeside(options)).toMatch(logo ? /\/chatgpt\.webp$/ : /\/face-\w+\.webp$/)
})

test("Claude Code has its own logo, and says that it runs on your computer", async () => {
	const known = { provenHost: "claude.ai", onThisComputer: true } as const
	const { screen } = await open({ before: (world) => comesIn(world, "Claude Code", known) })
	const connected = screen.getByRole("region", { name: "Connected" })
	await expect
		.element(connected.getByText("Can see and change · not used yet · on your computer"))
		.toBeVisible()
	const options = connected.getByRole("button", { name: "Claude Code, buna_new… options" })
	expect(pictureBeside(options)).toMatch(/\/claudeCode\.webp$/)
})

test("disconnecting asks first, naming which one", async () => {
	const { screen } = await open({ before: (world) => comesIn(world, "Home dashboard") })
	await screen.getByRole("button", { name: "Home dashboard, buna_new… options" }).click()
	await page.getByRole("menuitem", { name: "Disconnect" }).click()
	const question = page.getByRole("alertdialog")
	await expect.element(question.getByText("Disconnect Home dashboard?")).toBeVisible()
	await expect.element(question.getByText(/^buna_new… for Ana's Kitchen\./)).toBeVisible()
	await question.getByRole("button", { name: "Disconnect" }).click()
	await expect.element(screen.getByText("Home dashboard")).not.toBeInTheDocument()
})

test.each([
	["the agents in the card", true],
	["the button to connect one", false],
])("once the last agent is disconnected the focus is on %s", async (_place, card) => {
	const only = (world: World) => {
		none(world)
		comesIn(world, "Claude")
	}
	const { screen } = await open({ before: only, card })
	const options = screen.getByRole("button", { name: "Claude, buna_new… options" })
	await expect.element(options).toBeVisible()
	;(options.element() as HTMLElement).focus()
	await userEvent.keyboard("{Enter}")
	await expect.element(page.getByRole("menuitem", { name: "Disconnect" })).toBeVisible()
	await userEvent.keyboard("{Enter}")
	const question = page.getByRole("alertdialog")
	await question.getByRole("button", { name: "Disconnect" }).click()
	await expect.element(screen.getByText("No agents yet")).toBeVisible()
	await expect
		.element(card ? panel().getByRole("group", { name: "Connect an agent" }) : connectButton())
		.toHaveFocus()
})

test("a manual token is copied once and never shown in full", async () => {
	const { screen, steps } = await open()
	await connectButton().click()
	await panel()
		.getByRole("button", { name: /^Create manual token/ })
		.click()
	// The form names the household the token will open, fixed when it opened, and takes the panel's place.
	await expect.element(page.getByText(/^For Ana's Kitchen, /)).toBeVisible()
	await expect.element(panel()).not.toBeInTheDocument()
	await page.getByLabelText("Name").fill("Home dashboard")
	await page.getByRole("button", { name: "Create token" }).click()
	await expect.element(page.getByText("Manual token created")).toBeVisible()
	await page.getByRole("button", { name: "Copy token" }).click()
	const token = clipboard[0] ?? ""
	expect(token).toMatch(/^buna_fake_/)
	expect(document.body.textContent).not.toContain(token)
	await page.getByRole("button", { name: "Done" }).click()
	await expect.element(screen.getByText("Home dashboard")).toBeVisible()
	expect(steps).toEqual(["new", undefined])
	await expect.element(connectButton()).toHaveFocus()
})

test("a token is made for the household its form named, even after a switch in another tab", async () => {
	const { world } = await open({
		before: (w) =>
			w.fake.db.insert("householdMembers", {
				householdId: w.settings.otherHouseholdId,
				userId: w.seeded.userIds.ana,
				role: "member",
			}),
	})
	await connectButton().click()
	await panel()
		.getByRole("button", { name: /^Create manual token/ })
		.click()
	await page.getByLabelText("Name").fill("Home dashboard")
	await world.fake.client.mutation(api.householdMembers.setDefaultHousehold, {
		householdId: world.settings.otherHouseholdId,
	})
	await page.getByRole("button", { name: "Create token" }).click()
	await expect.element(page.getByText("Manual token created")).toBeVisible()
	const made = world.fake.db.all("bearerTokens").filter((row) => row.label === "Home dashboard")
	expect(made.map((row) => row.householdId)).toEqual([world.seeded.householdId])
})
