// Settings in a real browser on the fake world: who sees what (instance owner, household owner,
// member), invites by link, member management through the confirm dialog, tokens shown once and
// never on screen, device preferences, preferences, account deletion and setup.
import "../../../design-system/styles/app.css"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { api, ERROR_COPY } from "@/backend"
import { fakeDomainError } from "@/backend/fake"
import { landPack, landPlus, spendAllowance } from "../../../../fixtures/household/billing"
import { personPhoto } from "../../../../fixtures/household/demo/photos"
import {
	createSettingsWorld,
	type SettingsWorldOptions,
} from "../../../../fixtures/household/settings-world"
import type { SettingsSection } from "../actions/sections"
import { PACK_VALIDITY } from "../limits"
import { SettingsScreen } from "./SettingsScreen"

const DEVICE = { theme: "system", singleKeys: true } as const
let clipboard: string[] = []

beforeEach(async () => {
	clipboard = []
	vi.spyOn(navigator.clipboard, "writeText").mockImplementation(async (text) => {
		clipboard.push(text)
	})
	localStorage.clear()
	await page.viewport(1280, 900)
})
afterEach(() => vi.restoreAllMocks())

async function open(
	section: SettingsSection | null,
	options: SettingsWorldOptions & {
		frame?: "desktop" | "mobile"
		checkout?: "success" | "pack_success"
		limit?: "messages" | "imports"
		/** Seeds more before the first render (direct db writes don't wake live queries). */
		before?: (world: ReturnType<typeof createSettingsWorld>) => void
	} = {},
) {
	const world = createSettingsWorld(options)
	options.before?.(world)
	const screen = await render(
		<world.Providers>
			<SettingsScreen
				section={section}
				frame={options.frame ?? "desktop"}
				device={DEVICE}
				checkout={options.checkout}
				limit={options.limit}
			/>
		</world.Providers>,
	)
	return { world, screen }
}

describe("Plan", () => {
	test("shows on a hosted plan", async () => {
		const { screen } = await open("plan", { plan: "free" })
		const nav = screen.getByRole("navigation", { name: "Settings sections" })
		await expect.element(nav.getByRole("link", { name: "Plan" })).toBeVisible()
		await expect.element(screen.getByText("8 of 10 used")).toBeVisible()
	})

	test("just back from paying, it waits for the plan, then says so, and never offers it twice", async () => {
		const { world, screen } = await open("plan", { plan: "free", checkout: "success" })
		const note = screen.getByRole("status")
		await expect.element(note.getByText("Setting up Cloud Plus")).toBeVisible()
		await expect.element(screen.getByText("8 of 10 used")).toBeVisible()
		await expect
			.element(screen.getByRole("button", { name: "Get Cloud Plus" }))
			.not.toBeInTheDocument()
		landPlus(world.fake.db)
		world.fake.refresh()
		await expect.element(note.getByText("You're on Cloud Plus")).toBeVisible()
		await expect.element(screen.getByText("8 of 200 used")).toBeVisible()
	})

	test("the cake is put together as Cloud Plus lands, and the finished one stays", async () => {
		const { world, screen } = await open("plan", { plan: "free", checkout: "success" })
		const files = () =>
			[...document.querySelectorAll<HTMLImageElement>("[data-plan-cake] img")]
				.filter((img) => getComputedStyle(img).opacity === "1" && !img.dataset.layer)
				.map((img) => img.src.split("/").pop())
		await expect.poll(files).toEqual(["free.webp"])
		landPlus(world.fake.db)
		world.fake.refresh()
		await expect.element(screen.getByText("You're on Cloud Plus")).toBeVisible()
		const cake = document.querySelector("[data-plan-cake]")
		await expect.poll(() => cake?.getAnimations({ subtree: true }).length).toBeGreaterThan(5)
		await expect.poll(files, { timeout: 6000 }).toContain("plus.webp")
	})

	test("back on Free, nothing of the cake stays behind", async () => {
		const { world, screen } = await open("plan", { plan: "free", checkout: "success" })
		await expect.element(screen.getByText("Setting up Cloud Plus")).toBeVisible()
		const row = { ...world.fake.db.all("billingStatus")[0] }
		landPlus(world.fake.db)
		world.fake.refresh()
		const cake = document.querySelector("[data-layer=cake]")
		await expect.poll(() => cake && getComputedStyle(cake).opacity).toBe("1")
		world.fake.db.patch(row._id as never, row as never)
		world.fake.refresh()
		await expect.element(screen.getByText("Cloud Free", { exact: true })).toBeVisible()
		await expect.poll(() => cake && getComputedStyle(cake).opacity).toBe("0")
	})

	test("the picture is wider than a phone, the page is not", async () => {
		await page.viewport(375, 800)
		const { screen } = await open("plan", { plan: "plus", frame: "mobile" })
		await expect.element(screen.getByText("142 of 200 used")).toBeVisible()
		expect(document.documentElement.scrollWidth).toBe(375)
	})

	test("a used-up month shows on the cake, and what comes back brings it back", async () => {
		const { world, screen } = await open("plan", {
			plan: "plus",
			before: (world) => spendAllowance(world.fake.db, "messages"),
		})
		await expect.element(screen.getByText("200 of 200 used")).toBeVisible()
		const cake = () =>
			[...document.querySelectorAll<HTMLImageElement>("[data-plan-cake] img")]
				.filter((img) => getComputedStyle(img).opacity === "1")
				.map((img) => img.src.split("/").pop())
				.at(-1)
		await expect.poll(cake).toBe("gone.webp")
		landPack(world.fake.db)
		world.fake.refresh()
		await expect.poll(cake).toBe("plus.webp")
	})

	test("before checkout the berries land on the cake, over the sheet's edge", async () => {
		const { screen } = await open("plan", { plan: "free" })
		await screen.getByRole("button", { name: "Get Cloud Plus" }).click()
		await expect.element(screen.getByRole("dialog", { name: "Cloud Plus" })).toBeVisible()
		const cake = document.querySelector("[data-plan-cake=sheet]")
		const sheet = document.querySelector("[data-shape=dialog]")
		const berry = cake?.querySelector("[data-layer=berries-1]")
		await expect.poll(() => berry && getComputedStyle(berry).opacity).toBe("1")
		await expect
			.poll(() => cake?.querySelector<HTMLImageElement>('img[src$="plus.webp"]')?.naturalWidth)
			.toBeGreaterThan(0)
		expect(cake?.getBoundingClientRect().top).toBeLessThan(sheet?.getBoundingClientRect().top ?? 0)
	})

	test("a pack that hasn't arrived yet isn't called ready", async () => {
		const { screen } = await open("plan", { plan: "free", checkout: "pack_success" })
		await expect.element(screen.getByText("Adding your pack")).toBeVisible()
		await expect.element(screen.getByText("Your pack is ready")).not.toBeInTheDocument()
	})

	test("a self-hosted Buna has no plan: the link opens General", async () => {
		const { screen } = await open("plan")
		await expect.element(screen.getByRole("heading", { name: "General" })).toBeVisible()
		await expect.element(screen.getByRole("link", { name: "Plan" })).not.toBeInTheDocument()
	})

	test("Get Cloud Plus states the price first; a refused checkout says so and stays", async () => {
		const { world, screen } = await open("plan", { plan: "free" })
		world.billing.failNext("unavailable")
		await screen.getByRole("button", { name: "Get Cloud Plus" }).click()
		const dialog = screen.getByRole("dialog")
		await expect.element(dialog.getByText("a month, tax included")).toBeVisible()
		await dialog.getByRole("button", { name: "Continue to checkout" }).click()
		await expect.element(page.getByText(ERROR_COPY.generic)).toBeVisible()
		await dialog.getByRole("button", { name: "Close" }).click()
		await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument()
	})

	test("on Plus, the owner manages the subscription; pack credits stand apart", async () => {
		const owner = await open("plan", { plan: "plus" })
		await expect
			.element(owner.screen.getByRole("button", { name: "Manage subscription" }))
			.toBeVisible()
		await expect.element(owner.screen.getByText("Pack credits")).toBeVisible()
	})

	test("arriving from a used-up allowance, the owner reads what ran out and what helps", async () => {
		const { world, screen } = await open("plan", {
			plan: "free",
			limit: "messages",
			before: (world) => spendAllowance(world.fake.db, "messages"),
		})
		const notice = screen.getByRole("region", { name: /^That's all 10 messages for / })
		await expect.element(notice).toBeVisible()
		await expect
			.element(
				notice.getByRole("button", {
					name: /^Get Cloud Plus 200 messages, 100 imports.* a month$/,
				}),
			)
			.toBeVisible()
		world.billing.failNext("unavailable")
		await notice.getByRole("button", { name: /^Get a pack: 200 messages .5 once$/ }).click()
		await expect.element(notice.getByText(ERROR_COPY.generic)).toBeVisible()
		await expect.element(notice.getByText(PACK_VALIDITY)).toBeVisible()
		await expect.element(notice.getByRole("link", { name: "Not now" })).toBeVisible()
	})

	test("a member reads the same limit with nothing to buy", async () => {
		const { screen } = await open("plan", {
			plan: "plus",
			limit: "messages",
			signedInAs: "chris",
			before: (world) => {
				spendAllowance(world.fake.db, "messages")
				const row = world.fake.db.all("billingStatus")[0]
				if (row)
					world.fake.db.patch(row._id, {
						actions: { checkoutAvailable: false, portalAvailable: false },
					})
			},
		})
		const notice = screen.getByRole("region", { name: /^You've used \w+'s 200 messages$/ })
		await expect.element(notice).toBeVisible()
		await expect.element(notice.getByRole("button")).not.toBeInTheDocument()
		await expect.element(notice.getByText(PACK_VALIDITY)).not.toBeInTheDocument()
	})

	test("a link to a limit that hasn't run out opens the plain page", async () => {
		const { screen } = await open("plan", { plan: "plus", limit: "imports" })
		await expect.element(screen.getByText("31 of 100 used")).toBeVisible()
		await expect.element(screen.getByRole("link", { name: "Not now" })).not.toBeInTheDocument()
	})

	test("on Plus, a member sees the meters but not the owner's control", async () => {
		const member = await open("plan", {
			plan: "plus",
			signedInAs: "chris",
			before: (world) => {
				const row = world.fake.db.all("billingStatus")[0]
				if (row)
					world.fake.db.patch(row._id, {
						actions: { checkoutAvailable: false, portalAvailable: false },
					})
			},
		})
		await expect.element(member.screen.getByText("142 of 200 used")).toBeVisible()
		await expect
			.element(member.screen.getByRole("button", { name: "Manage subscription" }))
			.not.toBeInTheDocument()
	})
})

describe("who sees This Buna", () => {
	test("the instance owner gets Setup, AI and keys and Email in the nav", async () => {
		const { screen } = await open("general")
		const nav = screen.getByRole("navigation", { name: "Settings sections" })
		await expect.element(nav.getByRole("link", { name: /AI and keys/ })).toBeVisible()
		await expect.element(nav.getByRole("link", { name: /Setup/ }).getByText("2 of 5")).toBeVisible()
	})

	test("a member sees no This Buna, and a deep link says it is not theirs", async () => {
		const { screen } = await open("setup", { signedInAs: "chris" })
		await expect.element(screen.getByText("Only the owner of this Buna can see this")).toBeVisible()
		await expect.element(screen.getByRole("link", { name: /AI and keys/ })).not.toBeInTheDocument()
		await expect.element(screen.getByText("Set up this Buna")).not.toBeInTheDocument()
	})

	test("keys are status only, with the command that sets them", async () => {
		const { screen } = await open("keys", { keys: { agent: true } })
		const openRouter = screen.getByRole("region", { name: "OpenRouter" })
		await expect.element(openRouter.getByText("Set on the server")).toBeVisible()
		const openAi = screen.getByRole("region", { name: "OpenAI" })
		await expect.element(openAi.getByText("Not set")).toBeVisible()
		await openAi.getByRole("button", { name: "Copy the OpenAI command" }).click()
		expect(clipboard).toEqual(["npx convex env set OPENAI_API_KEY <your key>"])
	})

	test("with OpenAI set, the OpenRouter badge says its key is unknown, and the line says why", async () => {
		const { screen } = await open("keys", { keys: { agent: true, voice: true } })
		const openRouter = screen.getByRole("region", { name: "OpenRouter" })
		await expect.element(openRouter.getByText("Unknown", { exact: true })).toBeVisible()
		await expect
			.element(openRouter.getByText(/^The server reports this key and the OpenAI key/))
			.toBeVisible()
		await expect.element(openRouter.getByText("Set on the server")).not.toBeInTheDocument()
	})
})

describe("household", () => {
	test("an owner creates an invite link, which is copied and listed, then revokes it", async () => {
		const { screen } = await open("household")
		const invites = screen.getByRole("region", { name: "Invites" })
		await expect.element(invites.getByText("…51820c77")).toBeVisible()
		await invites.getByRole("button", { name: "Create invite link" }).click()
		await vi.waitFor(() => expect(clipboard[0]).toMatch(/\/join\?token=invite_/))
		const token = new URL(clipboard[0] ?? "").searchParams.get("token") ?? ""
		await expect.element(invites.getByText(`…${token.slice(-8)}`)).toBeVisible()
		await invites.getByRole("button", { name: `Revoke invite ending ${token.slice(-8)}` }).click()
		await expect.element(invites.getByText(`…${token.slice(-8)}`)).not.toBeInTheDocument()
	})

	test("one tap turns an invite an agent got ready into a copied link", async () => {
		const { screen } = await open("household")
		const invites = screen.getByRole("region", { name: "Invites" })
		await expect.element(invites.getByText("Prepared by Claude")).toBeVisible()
		await invites.getByRole("button", { name: "Create link for Noor" }).click()
		await vi.waitFor(() => expect(clipboard[0]).toMatch(/\/join\?token=invite_/))
		await expect.element(invites.getByText("Noor")).not.toBeInTheDocument()
	})

	test("an owner resets the shopping list's link", async () => {
		const { world, screen } = await open("household", {
			before: ({ fake, seeded }) =>
				fake.db.insert("shoppingLists", {
					householdId: seeded.householdId,
					status: "active",
					shareToken: "share-old",
				}),
		})
		await screen.getByRole("button", { name: "Reset link" }).click()
		await page.getByRole("alertdialog").getByRole("button", { name: "Reset link" }).click()
		const token = () => world.fake.db.all("shoppingLists")[0]?.shareToken
		await expect.poll(token).toMatch(/^share_/)
	})

	test("dismissing it makes no link", async () => {
		const { screen } = await open("household")
		const invites = screen.getByRole("region", { name: "Invites" })
		await invites.getByRole("button", { name: "Dismiss invite for Noor" }).click()
		await expect.element(invites.getByText("Noor")).not.toBeInTheDocument()
		expect(clipboard).toHaveLength(0)
	})

	test("making a member an owner asks with their name, then shows them as an owner", async () => {
		const { screen } = await open("household")
		await screen.getByRole("button", { name: "Chris options" }).click()
		await page.getByRole("menuitem", { name: "Make owner" }).click()
		const dialog = page.getByRole("alertdialog")
		await expect.element(dialog.getByText("Make Chris an owner?")).toBeVisible()
		await dialog.getByRole("button", { name: "Make owner" }).click()
		const members = screen.getByRole("region", { name: "Members" })
		await vi.waitFor(async () => expect(members.getByText("Owner").elements()).toHaveLength(2))
	})

	test("a right-click on a member opens the same menu as its ⋯", async () => {
		const { screen } = await open("household")
		await screen.getByText("chris@example.com").click({ button: "right" })
		await page.getByRole("menuitem", { name: "Make owner" }).click()
		await expect
			.element(page.getByRole("alertdialog").getByText("Make Chris an owner?"))
			.toBeVisible()
	})

	test("members are told apart by their email", async () => {
		const { screen } = await open("household")
		const members = screen.getByRole("region", { name: "Members" })
		await expect.element(members.getByText("chris@example.com")).toBeVisible()
	})

	test("a member sees the household but no invites, no ⋯, and can leave", async () => {
		const { screen } = await open("household", { signedInAs: "chris" })
		await expect.element(screen.getByText("(you)")).toBeVisible()
		await expect.element(screen.getByRole("region", { name: "Invites" })).not.toBeInTheDocument()
		await expect.element(screen.getByRole("button", { name: /options$/ })).not.toBeInTheDocument()
		await expect.element(screen.getByRole("button", { name: "Leave household" })).toBeVisible()
	})

	test("an invite waiting for this person joins on Join", async () => {
		const { world, screen } = await open("household", { signedInAs: "chris" })
		await screen.getByRole("button", { name: "Join Lindqvist Table" }).click()
		await vi.waitFor(() =>
			expect(
				world.fake.db
					.all("householdMembers")
					.some(
						(m) =>
							m.householdId === world.settings.otherHouseholdId &&
							m.userId === world.seeded.userIds.chris,
					),
			).toBe(true),
		)
	})

	test("Account lists every household; Make default moves the one Buna opens on", async () => {
		const { world, screen } = await open("account", {
			signedInAs: "chris",
			before: (w) =>
				w.fake.db.insert("householdMembers", {
					householdId: w.settings.otherHouseholdId,
					userId: w.seeded.userIds.chris,
					role: "member",
				}),
		})
		const households = screen.getByRole("region", { name: "Households" })
		await households.getByRole("button", { name: "Make Lindqvist Table the default" }).click()
		await expect
			.element(households.getByRole("button", { name: "Make Ana's Kitchen the default" }))
			.toBeVisible()
		// The pressed button is gone: focus lands on the new Default label, and the switch is said.
		await expect.element(households.getByText("Default")).toHaveFocus()
		await expect
			.element(screen.getByRole("status").filter({ hasText: "default household" }))
			.toHaveTextContent("Lindqvist Table is now your default household.")
		const lindqvist = world.fake.db
			.all("householdMembers")
			.find(
				(m) =>
					m.householdId === world.settings.otherHouseholdId &&
					m.userId === world.seeded.userIds.chris,
			)
		expect(lindqvist?.isDefault).toBe(true)
		// That focus is used once: after the person moves on, a switch made elsewhere (another tab
		// going back and forth) never pulls focus back to the list.
		const exportData = screen.getByRole("button", { name: "Export my data" })
		exportData.element().focus()
		await switchElsewhere(world, world.seeded.householdId, "Make Lindqvist Table the default")
		await switchElsewhere(world, world.settings.otherHouseholdId, "Make Ana's Kitchen the default")
		await expect.element(exportData).toHaveFocus()
	})

	test("moving on while Make default is still saving keeps focus where the person put it", async () => {
		const { screen } = await open("account", {
			signedInAs: "chris",
			latencyMs: 150,
			before: (w) =>
				w.fake.db.insert("householdMembers", {
					householdId: w.settings.otherHouseholdId,
					userId: w.seeded.userIds.chris,
					role: "member",
				}),
		})
		const households = screen.getByRole("region", { name: "Households" })
		await households.getByRole("button", { name: "Make Lindqvist Table the default" }).click()
		const exportData = screen.getByRole("button", { name: "Export my data" })
		exportData.element().focus()
		await expect
			.element(households.getByRole("button", { name: "Make Ana's Kitchen the default" }))
			.toBeVisible()
		await settle()
		await expect.element(exportData).toHaveFocus()
		await expect
			.element(screen.getByRole("status").filter({ hasText: "default household" }))
			.toHaveTextContent("Lindqvist Table is now your default household.")
	})

	test("a refused Make default puts the button back, and focus with it", async () => {
		const { world, screen } = await open("account", {
			signedInAs: "chris",
			latencyMs: 600,
			before: (w) =>
				w.fake.db.insert("householdMembers", {
					householdId: w.settings.otherHouseholdId,
					userId: w.seeded.userIds.chris,
					role: "member",
				}),
		})
		world.fake.failNext(
			"householdMembers:setDefaultHousehold",
			fakeDomainError("forbidden", "You can't switch to that household."),
		)
		const households = screen.getByRole("region", { name: "Households" })
		const makeLindqvist = households.getByRole("button", {
			name: "Make Lindqvist Table the default",
		})
		await makeLindqvist.click()
		// The switch shows at once and the new Default label takes focus while it saves…
		await expect
			.element(households.getByRole("button", { name: "Make Ana's Kitchen the default" }))
			.toBeVisible()
		// …then the refusal puts the button back, and focus returns to it.
		await expect.element(makeLindqvist).toHaveFocus()

		// Once the person has moved on, a refusal leaves focus alone, even where focus then fell back
		// to the page (a control that disables itself while it works, say).
		world.fake.failNext(
			"householdMembers:setDefaultHousehold",
			fakeDomainError("forbidden", "You can't switch to that household."),
		)
		await makeLindqvist.click()
		await expect
			.element(households.getByRole("button", { name: "Make Ana's Kitchen the default" }))
			.toBeVisible()
		const exportData = screen.getByRole("button", { name: "Export my data" }).element()
		exportData.focus()
		exportData.blur()
		await expect.element(makeLindqvist).toBeVisible()
		await settle()
		expect(document.activeElement).toBe(document.body)
	})
})

/** Another tab makes `householdId` the default; resolves once this screen shows it. */
async function switchElsewhere(
	world: ReturnType<typeof createSettingsWorld>,
	householdId: string,
	shown: string,
) {
	await world.fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId })
	await expect.element(page.getByRole("button", { name: shown })).toBeVisible()
	await settle()
}

/** Lets effects that follow a render run before a focus assertion reads the result. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 50))

describe("connected apps", () => {
	test("a token is made for the household its form named, even after a switch in another tab", async () => {
		const { world, screen } = await open("connected-apps", {
			before: (w) =>
				w.fake.db.insert("householdMembers", {
					householdId: w.settings.otherHouseholdId,
					userId: w.seeded.userIds.ana,
					role: "member",
				}),
		})
		await screen.getByRole("button", { name: "Create manual token" }).click()
		await page.getByLabelText("Name").fill("Home dashboard")
		await world.fake.client.mutation(api.householdMembers.setDefaultHousehold, {
			householdId: world.settings.otherHouseholdId,
		})
		await page.getByRole("button", { name: "Create token" }).click()
		await expect.element(page.getByText("Manual token created")).toBeVisible()
		const made = world.fake.db.all("bearerTokens").filter((row) => row.label === "Home dashboard")
		expect(made.map((row) => row.householdId)).toEqual([world.seeded.householdId])
	})

	test("a manual token is copied once and never shown in full; revoking asks first", async () => {
		const { screen } = await open("connected-apps")
		await screen.getByRole("button", { name: "Create manual token" }).click()
		// The form names the household the token will open, fixed when it opened.
		await expect.element(page.getByText(/^For Ana's Kitchen, /)).toBeVisible()
		await page.getByLabelText("Name").fill("Home dashboard")
		await page.getByRole("button", { name: "Create token" }).click()
		await expect.element(page.getByText("Manual token created")).toBeVisible()
		await page.getByRole("button", { name: "Copy token" }).click()
		const token = clipboard[0] ?? ""
		expect(token).toMatch(/^buna_fake_/)
		expect(document.body.textContent).not.toContain(token)
		await page.getByRole("button", { name: "Done" }).click()
		// The row's button names the token's prefix too, so two of the same name read apart.
		await screen.getByRole("button", { name: /^Revoke Home dashboard, buna_/ }).click()
		await expect.element(page.getByText("Revoke Home dashboard?")).toBeVisible()
		await page.getByRole("alertdialog").getByRole("button", { name: "Revoke" }).click()
		await expect.element(screen.getByText("Home dashboard")).not.toBeInTheDocument()
	})

	test("the paste-first prompt carries the MCP address and no secret", async () => {
		const { screen } = await open("connected-apps")
		await screen.getByRole("button", { name: "Copy setup for my assistant" }).click()
		expect(clipboard[0]).toContain("URL: https://api.example.org/mcp")
		await screen.getByRole("button", { name: "Claude Code" }).click()
		await screen.getByRole("button", { name: "Copy Claude Code setup" }).click()
		expect(clipboard[1]).toBe(
			"claude mcp add --transport http --scope user buna https://api.example.org/mcp",
		)
	})
})

describe("this device and the household's preferences", () => {
	test("theme and single-letter shortcuts go through the shell's actions", async () => {
		const { world, screen } = await open("general")
		await screen.getByRole("tab", { name: "Dark" }).click()
		await vi.waitFor(() => expect(world.device.get().theme).toBe("dark"))
		expect(document.documentElement.dataset.theme).toBe("dark")
		const keyboard = (await open("keyboard")).screen
		await keyboard.getByRole("switch", { name: "Single-letter shortcuts" }).click()
		await vi.waitFor(() => expect(world.device.get().singleKeys).toBe(false))
		world.device.reset()
	})

	test("servings step and a time limit is picked; no dinner time anywhere", async () => {
		const { world, screen } = await open("preferences")
		await screen.getByRole("button", { name: "More servings" }).click()
		await expect
			.element(screen.getByRole("group", { name: "Default servings" }))
			.toHaveTextContent("4")
		await screen.getByRole("button", { name: "Weeknight max, 30 min" }).click()
		await page.getByRole("menuitemradio", { name: "45 min" }).click()
		await expect
			.element(screen.getByRole("button", { name: "Weeknight max, 45 min" }))
			.toBeVisible()
		const household = world.fake.db.get(world.seeded.householdId)
		expect(household?.schedule).toEqual({ weeknightMaxMinutes: 45, weekendMaxMinutes: 90 })
		expect(document.body.textContent).not.toMatch(/dinner time/i)
	})

	test("with no default servings, minus is off and + starts at 4", async () => {
		const { world, screen } = await open("preferences", {
			before: (w) =>
				w.fake.db.patch(w.seeded.householdId, { defaultServings: undefined, schedule: undefined }),
		})
		const servings = screen.getByRole("group", { name: "Default servings" })
		const saved = () => world.fake.db.get(world.seeded.householdId)?.defaultServings
		await expect.element(servings).toHaveTextContent("Not set")
		await expect.element(servings.getByRole("button", { name: "Fewer servings" })).toBeDisabled()
		expect(saved()).toBeUndefined()
		await servings.getByRole("button", { name: "More servings" }).click()
		await expect.element(servings).toHaveTextContent("4")
		await vi.waitFor(() => expect(saved()).toBe(4))
	})

	test("a refused change to servings goes back to the number before it, and says so", async () => {
		const { world, screen } = await open("preferences", { latencyMs: 100 })
		world.fake.failNext(
			"households:upsertHousehold",
			fakeDomainError("forbidden", "Only a member can change this household."),
		)
		const servings = screen.getByRole("group", { name: "Default servings" })
		await servings.getByRole("button", { name: "More servings" }).click()
		await expect.element(servings).toHaveTextContent("4")
		await expect.element(servings).toHaveTextContent("3")
		await expect.element(page.getByText("Only a member can change this household.")).toBeVisible()
	})
})

describe("account and setup", () => {
	test("the photo sign-in gave stands for the person, and their letter when it won't load", async () => {
		const photo = (image: string) => ({
			before: (w: ReturnType<typeof createSettingsWorld>) =>
				w.fake.db.patch(w.seeded.userIds.ana, { image }),
		})
		const { screen } = await open("account", photo(personPhoto("ana")))
		const profile = screen.getByRole("region", { name: "Profile" })
		await vi.waitFor(() => expect(profile.element().querySelector("img")).toBeVisible())
		expect(profile.element().querySelector("img")?.referrerPolicy).toBe("no-referrer")
		await screen.unmount()

		const broken = (await open("account", photo("data:image/png;base64,broken"))).screen
		const letter = broken.getByRole("region", { name: "Profile" })
		await expect.element(letter.getByText("A", { exact: true })).toBeVisible()
		await vi.waitFor(() => expect(letter.element().querySelector("img")).toBeNull())
	})

	test.each([
		["connected-apps", "Connected"],
		["account", "Households"],
		["preferences", "Cooking"],
	] as const)("%s loads as tall as it stands, on a phone and a desktop", async (section, name) => {
		for (const [width, frame] of [
			[390, "mobile"],
			[1280, "desktop"],
		] as const) {
			await page.viewport(width, 900)
			const { screen } = await open(section, { frame, latencyMs: 300 })
			const card = () =>
				screen.getByRole("region", { name }).element().querySelector(".card-surface") as HTMLElement
			expect(card().querySelector("[data-skeleton]")).not.toBeNull()
			const loading = card().offsetHeight
			await vi.waitFor(() => expect(document.querySelector("[data-skeleton]")).toBeNull())
			expect(card().offsetHeight).toBe(loading)
			await screen.unmount()
		}
	})

	test("delete needs DELETE typed, then the confirm, then signs out", async () => {
		const { world, screen } = await open("delete-account")
		const button = screen.getByRole("button", { name: "Delete account" })
		await expect.element(button).toBeDisabled()
		await screen.getByLabelText("Type DELETE to confirm").fill("DELETE")
		await button.click()
		await expect.element(page.getByText("Delete account?")).toBeVisible()
		await page.getByRole("alertdialog").getByRole("button", { name: "Delete account" }).click()
		await vi.waitFor(() => expect(world.fake.db.get(world.seeded.userIds.ana)).toBeNull())
	})

	test("skipping email counts it done, and Undo brings it back", async () => {
		// The Setup page says the count once: the Plan card's own header would only repeat the page.
		const { screen } = await open("setup")
		const intro = (done: number) => screen.getByText(`${done} of 5 done.`)
		await expect.element(intro(2)).toBeVisible()
		await expect.element(screen.getByText("Set up this Buna")).not.toBeInTheDocument()
		await screen.getByRole("button", { name: "Skip" }).click()
		await expect.element(intro(3)).toBeVisible()
		await page.getByRole("button", { name: "Undo" }).click()
		await expect.element(intro(2)).toBeVisible()
	})

	test("the phone list names the household and links each section", async () => {
		await page.viewport(390, 844)
		const { screen } = await open(null, { frame: "mobile" })
		await expect
			.element(screen.getByRole("link", { name: /Household.*Ana's Kitchen/ }))
			.toBeVisible()
		await expect.element(screen.getByRole("link", { name: /Keyboard/ })).not.toBeInTheDocument()
		await expect.element(screen.getByRole("button", { name: "Sign out" })).toBeVisible()
		await userEvent.click(screen.getByRole("link", { name: /Connected apps/ }))
	})
})
