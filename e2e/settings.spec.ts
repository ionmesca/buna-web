import { type BrowserContext, expect, type Page, test } from "@playwright/test"
import { anonymous, type Session, signIn } from "./support/backend.ts"

// S10 acceptance: Settings as the seeded owner (Ana, who also owns this Buna) on desktop and phone.
// An invite link is made and revoked, a token is made, copied once and revoked without its value
// ever reaching the page, the theme switches and stays on this device, and a member sees no This
// Buna (the member is a throwaway account that joins by link on the local lane, then is removed).
//
// E2E_SETTINGS_HARNESS=1 runs the same journeys on the fake Settings world instead
// (e2e/harness/settings.html on a dev server, no backend, the member is the fixture's Chris): the
// lane to use until the sign-in screen (S1) lets the seeded lane sign in.
const HARNESS = process.env.E2E_SETTINGS_HARNESS === "1"

function watchErrors(page: Page) {
	const errors: string[] = []
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text())
	})
	page.on("pageerror", (error) => errors.push(error.message))
	return errors
}

/** Opens a Settings path in the app frame (or the harness's copy of it) and waits for the frame. */
async function visit(page: Page, path: string, as?: "chris") {
	const url = HARNESS
		? `/e2e/harness/settings.html?path=${encodeURIComponent(path)}${as ? `&as=${as}` : ""}`
		: path
	await page.goto(url)
	await expect(page.locator("[data-shell=desktop], [data-shell=mobile]")).toBeVisible()
}

/** Chromium can read the clipboard back; WebKit in Playwright cannot. */
async function grantClipboard(context: BrowserContext, browserName: string) {
	if (browserName !== "chromium") return false
	await context.grantPermissions(["clipboard-read", "clipboard-write"])
	return true
}

test("the Settings preview opens protected routes with its fixture session", async ({ page }) => {
	const errors = watchErrors(page)
	for (const as of ["ana", "chris"]) {
		await page.goto(`/e2e/harness/settings.html?path=%2Fsettings%2Fyou&as=${as}`)
		await expect(page.locator('[data-settings="you"]')).toBeVisible()
		await expect(page.locator("[data-shell=desktop], [data-shell=mobile]")).toBeVisible()
	}
	expect(errors).toEqual([])
})

test.describe("as the owner", () => {
	test("an invite link is made, copied and listed, then revoked", async ({
		page,
		context,
		browserName,
	}) => {
		const canRead = await grantClipboard(context, browserName)
		await visit(page, "/settings/household")
		const invites = page.getByRole("region", { name: "Invites" })
		const revokes = invites.getByRole("button", { name: /^Revoke invite ending / })
		const create = page.getByRole("button", { name: "Invite someone" })
		await expect(create).toBeVisible() // the list has loaded with it
		const before = await revokes.evaluateAll((buttons) => buttons.map((b) => b.ariaLabel))
		await create.click()
		await expect(revokes).toHaveCount(before.length + 1)
		const after = await revokes.evaluateAll((buttons) => buttons.map((b) => b.ariaLabel))
		const made = after.find((label) => !before.includes(label)) ?? ""
		const ending = made.replace("Revoke invite ending ", "")
		if (canRead) {
			await expect(page.getByText("Link copied")).toBeVisible()
			const link = await page.evaluate(() => navigator.clipboard.readText())
			expect(new URL(link).pathname).toBe("/join")
			expect(new URL(link).searchParams.get("token")?.endsWith(ending)).toBe(true)
		}
		await invites.getByRole("button", { name: made }).click()
		await expect(invites.getByText(`…${ending}`)).toHaveCount(0)
		await expect(revokes).toHaveCount(before.length)
	})

	test("a token is shown masked, copied once and revoked; its value never reaches the page", async ({
		page,
		context,
		browserName,
	}) => {
		const canRead = await grantClipboard(context, browserName)
		const consoleText: string[] = []
		page.on("console", (message) => consoleText.push(message.text()))
		const label = `Kitchen display ${Date.now().toString(36)}`
		// The address it had before: people and Buna's own pages for agents still name it.
		await visit(page, "/settings/connected-apps?connect=new")
		await expect(page.locator('[data-settings="agents"]')).toBeVisible()
		await page.getByRole("button", { name: /^Create manual token/ }).click()
		const dialog = page
			.getByRole("dialog")
			.filter({ has: page.getByRole("button") })
			.last()
		await dialog.getByLabel("Name").fill(label)
		await dialog.getByRole("button", { name: "Create token" }).click()
		await expect(dialog.getByText("Manual token created")).toBeVisible()
		await expect(dialog.getByText(/^buna_.•+/)).toBeVisible()
		await dialog.getByRole("button", { name: "Copy token" }).click()
		if (canRead) {
			// Compared inside the page and reduced to booleans, so the value never enters the test's
			// own output, its trace or a failure message.
			const seen = await page.evaluate(async (logged) => {
				const token = await navigator.clipboard.readText()
				return {
					shaped: /^buna_\w{16,}$/.test(token),
					onPage: document.documentElement.outerHTML.includes(token),
					inConsole: logged.some((line) => line.includes(token)),
				}
			}, consoleText)
			expect(seen).toEqual({ shaped: true, onPage: false, inConsole: false })
		}
		await dialog.getByRole("button", { name: "Done" }).click()
		await expect(dialog).toHaveCount(0)
		await page.getByRole("button", { name: new RegExp(`^${label}, .*options$`) }).click()
		await page
			.getByRole("menuitem", { name: "Disconnect" })
			.or(page.getByRole("button", { name: "Disconnect" }))
			.click()
		const confirm = page.getByRole("alertdialog")
		await expect(confirm.getByText(`Disconnect ${label}?`)).toBeVisible()
		await confirm.getByRole("button", { name: "Disconnect" }).click()
		await expect(page.getByText(label)).toHaveCount(0)
	})

	test("the theme switches, stays after a reload and goes back to the system's", async ({
		page,
	}) => {
		const errors = watchErrors(page)
		await visit(page, "/settings/you")
		const html = page.locator("html")
		await page.getByRole("tab", { name: "Dark" }).click()
		await expect(html).toHaveAttribute("data-theme", "dark")
		await page.reload()
		await expect(page.getByRole("tab", { name: "Dark" })).toHaveAttribute("aria-selected", "true")
		await expect(html).toHaveAttribute("data-theme", "dark")
		await page.getByRole("tab", { name: "System" }).click()
		await expect(html).not.toHaveAttribute("data-theme", "dark")
		expect(errors).toEqual([])
	})

	test("the owner of this Buna sees Setup, AI and keys and Email", async ({ page, isMobile }) => {
		await visit(page, isMobile ? "/settings" : "/settings/you")
		await expect(page.getByRole("link", { name: /AI and keys/ })).toBeVisible()
		await expect(page.getByRole("link", { name: /^Setup/ })).toBeVisible()
		await expect(page.getByRole("link", { name: /^Email/ })).toBeVisible()
	})
})

test.describe("as a member", () => {
	test.use({ storageState: { cookies: [], origins: [] } })
	let owner: Session | null = null
	let householdId = ""
	let memberId = ""
	const member = {
		email: `member-${crypto.randomUUID().slice(0, 8)}@example.test`,
		password: crypto.randomUUID(),
	}

	test.beforeAll(async () => {
		if (HARNESS) return
		// A throwaway account on the local lane: it joins Ana's household by link, like a partner would.
		owner = await signIn("seeded")
		const household = await owner.query<{ householdId: string }>("households:getHousehold")
		householdId = household.householdId
		const listIds = async () =>
			(
				(await owner?.query<{ userId: string }[]>("householdMembers:listHouseholdMembers", {
					householdId,
				})) ?? []
			).map((row) => row.userId)
		const before = await listIds()
		const invite = await owner.mutation<{ token: string }>("householdInvites:createInvite", {
			householdId,
			role: "member",
		})
		const joined = await anonymous("seeded").action<{ ok: boolean; code?: string }>(
			"selfHost:acceptInviteWithPassword",
			{ inviteToken: invite.token, ...member, name: "Chris" },
		)
		if (!joined.ok) throw new Error(`the member could not join: ${joined.code}`)
		memberId = (await listIds()).find((id) => !before.includes(id)) ?? ""
	})

	test.afterAll(async () => {
		if (owner && memberId)
			await owner.mutation("householdMembers:removeHouseholdMember", {
				householdId,
				userId: memberId,
			})
	})

	/** Signs the member in through the app's own sign-in screen (S1), then opens `path`. */
	async function asMember(page: Page, path: string) {
		if (HARNESS) return visit(page, path, "chris")
		await page.goto("/sign-in")
		await page.getByLabel(/email/i).fill(member.email)
		await page.getByLabel(/^password/i).fill(member.password)
		await page.getByRole("button", { name: /sign in/i }).click()
		// Sign-in lands on "/", which then redirects to the member's room. Going on before that second
		// hop settles has WebKit cut the next goto short ("interrupted by another navigation to /plan").
		await page.waitForURL((url) => !url.pathname.startsWith("/sign-in") && url.pathname !== "/")
		await expect(page.locator("[data-shell=desktop], [data-shell=mobile]")).toBeVisible()
		await visit(page, path)
	}

	test("a member sees no This Buna, and a deep link to it says it is the owner's", async ({
		page,
		isMobile,
	}) => {
		await asMember(page, isMobile ? "/settings" : "/settings/you")
		await expect(page.getByRole("link", { name: /^Food/ })).toBeVisible()
		await expect(page.getByRole("link", { name: /AI and keys/ })).toHaveCount(0)
		await expect(page.getByRole("link", { name: /^Setup/ })).toHaveCount(0)
		await expect(page.getByText("Set up this Buna")).toHaveCount(0)
		await visit(page, "/settings/keys", HARNESS ? "chris" : undefined)
		await expect(page.getByText("Only the owner of this Buna can see this")).toBeVisible()
		await expect(page.getByText("npx convex env set")).toHaveCount(0)
	})
})
