/**
 * Session journeys on the seeded LOCAL lane (S1): the gate sends a signed-out visitor to sign in and
 * back; a wrong password gets our copy; sign out, then sign in again; an invite link makes an account
 * that belongs to the inviting household. Signed-out journeys start from an empty browser so the
 * owner's saved session (global setup) is never signed out under the other specs. Every account
 * made here is a throwaway on loopback, on the reserved .test domain.
 */
import { expect, type Page, test } from "@playwright/test"
import { signIn, TEST_OWNER } from "./support/backend.ts"

const SIGNED_OUT = { cookies: [], origins: [] }

// A redirect loop holds the machine-wide e2e lock: fail fast instead. Each test gets 45 s, and a
// page that navigates more than 30 times is closed, which fails whatever is waiting on it.
test.describe.configure({ timeout: 45_000 })
test.beforeEach(({ page }) => {
	let navigations = 0
	page.on("framenavigated", (frame) => {
		if (frame === page.mainFrame() && ++navigations > 30) void page.close()
	})
})
const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

async function signInHere(page: Page, email: string, password: string) {
	await page.getByLabel("Email", { exact: true }).fill(email)
	await page.getByLabel("Password", { exact: true }).fill(password)
	await page.getByRole("button", { name: "Sign in", exact: true }).click()
}

test.describe("signed out", () => {
	test.use({ storageState: SIGNED_OUT })

	test("the gate sends a visitor to sign in, and back to where they were going", async ({
		page,
	}) => {
		await page.goto("/library")
		await expect(page).toHaveURL(/\/sign-in\?next=%2Flibrary$/)
		await expect(page.getByRole("heading", { name: "Your kitchen, planned" })).toBeVisible()
		await expect(page.getByText("Forgot your password? Ask whoever runs this Buna.")).toBeVisible()
		await signInHere(page, TEST_OWNER.email, TEST_OWNER.password)
		await expect(page).toHaveURL(/\/library$/)
	})

	test("a wrong password gets our copy and nothing else changes", async ({ page }) => {
		await page.goto("/sign-in")
		await signInHere(page, TEST_OWNER.email, "not the password")
		await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText(
			"That email and password don't match.",
		)
		await expect(page).toHaveURL(/\/sign-in$/)
		await expect(page.getByLabel("Password", { exact: true })).toHaveValue("")
	})

	test("sign out, then sign in again", async ({ page }) => {
		await page.goto("/sign-in?next=%2Fplan")
		await signInHere(page, TEST_OWNER.email, TEST_OWNER.password)
		await expect(page).toHaveURL(/\/plan$/)
		await page.waitForFunction(() => "__buna" in window)
		const out = await page.evaluate(() =>
			(
				window as unknown as {
					__buna: { actions: { run(name: string, input: unknown): Promise<{ ok: boolean }> } }
				}
			).__buna.actions.run("sign_out", {}),
		)
		expect(out.ok).toBe(true)
		await expect(page).toHaveURL(/\/sign-in\?next=%2Fplan$/)
		await signInHere(page, TEST_OWNER.email, TEST_OWNER.password)
		await expect(page).toHaveURL(/\/plan$/)
	})

	test("an invite link makes an account in the inviting household", async ({ page }) => {
		const owner = await signIn("seeded")
		const households = await owner.query<
			Array<{ householdId: string; name: string; isDefault: boolean }>
		>("householdMembers:listHouseholdsForUser")
		const home = households.find((row) => row.isDefault) ?? households[0]
		if (!home) throw new Error("the seeded owner has no household")
		const email = `sam-${unique()}@anas-kitchen.test`
		const invite = await owner.mutation<{ token: string }>("householdInvites:createInvite", {
			householdId: home.householdId,
			inviteeEmail: email,
			role: "member",
		})

		await page.goto(`/join?token=${encodeURIComponent(invite.token)}`)
		await expect(page.getByRole("heading", { name: `Join ${home.name}` })).toBeVisible()
		await expect(page.getByLabel("Email", { exact: true })).toHaveValue(email)
		await page.getByLabel("Your name", { exact: true }).fill("Sam")
		await page.getByLabel("Password", { exact: true }).fill("local e2e only, not a secret")
		await page.getByRole("button", { name: "Join", exact: true }).click()
		await expect(page).not.toHaveURL(/\/join/)

		const sam = await signIn("seeded", { email, password: "local e2e only, not a secret" })
		const mine = await sam.query<Array<{ householdId: string; isDefault: boolean }>>(
			"householdMembers:listHouseholdsForUser",
		)
		expect(mine.find((row) => row.isDefault)?.householdId).toBe(home.householdId)
	})
})
