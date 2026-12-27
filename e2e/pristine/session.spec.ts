/**
 * The owner claim on a brand-new LOCAL backend (S1), once per pristine project. A link replaced by a
 * newer one gets its copy; a double press makes one account and lands on onboarding signed in; two
 * tabs claiming at the same moment end with exactly one owner, and the other tab is told the Buna
 * was just claimed. Test values only, on loopback.
 */
import type { Page } from "@playwright/test"
import { anonymous, mintOwnerClaim, signIn } from "../support/backend.ts"
import { expect, test } from "../support/pristine.ts"

const PASSWORD = "local e2e only, not a secret"

// A fresh backend boots inside each test (the pristine fixture), so tests get three minutes; a
// redirect loop still fails fast: a page that navigates more than 30 times is closed.
test.describe.configure({ timeout: 180_000 })
function tripwire(page: Page) {
	let navigations = 0
	page.on("framenavigated", (frame) => {
		if (frame === page.mainFrame() && ++navigations > 30) void page.close()
	})
	return page
}

async function fillClaim(page: Page, name: string, email: string) {
	await page.getByLabel("Your name", { exact: true }).fill(name)
	await page.getByLabel("Email", { exact: true }).fill(email)
	await page.getByLabel("Password", { exact: true }).fill(PASSWORD)
}

test("a replaced link gets its copy; a double press claims once and opens onboarding", async ({
	page,
	pristine,
}) => {
	tripwire(page)
	const replaced = mintOwnerClaim(pristine)
	const current = mintOwnerClaim(pristine)

	await page.goto(`/claim?token=${encodeURIComponent(replaced)}`)
	await expect(page.getByRole("heading", { name: "Claim your Buna" })).toBeVisible()
	await fillClaim(page, "Ana", "ana@anas-kitchen.test")
	await page.getByRole("button", { name: "Claim this Buna" }).click()
	await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText(
		"This claim link doesn't work. It may be copied wrong, or a newer link replaced it.",
	)

	await page.goto(`/claim?token=${encodeURIComponent(current)}`)
	await fillClaim(page, "Ana", "ana@anas-kitchen.test")
	await page.getByRole("button", { name: "Claim this Buna" }).dblclick()
	await expect(page).toHaveURL(/\/onboarding\/welcome$/, { timeout: 30_000 })
	expect(await anonymous(pristine).query("selfHost:instanceStatus")).toMatchObject({
		claimed: true,
	})
	// One account, and it can sign in with the password it chose.
	await signIn(pristine, { email: "ana@anas-kitchen.test", password: PASSWORD })
})

test("two tabs claim at once: exactly one owner, the other tab is told it was just claimed", async ({
	browser,
	pristine,
}) => {
	const token = mintOwnerClaim(pristine)
	const [left, right] = await Promise.all([browser.newContext(), browser.newContext()])
	try {
		const [a, b] = (await Promise.all([left.newPage(), right.newPage()])).map(tripwire) as [
			Page,
			Page,
		]
		const link = `/claim?token=${encodeURIComponent(token)}`
		await Promise.all([a.goto(link), b.goto(link)])
		await fillClaim(a, "Ana", "ana@anas-kitchen.test")
		await fillClaim(b, "Chris", "chris@anas-kitchen.test")
		await Promise.all([
			a.getByRole("button", { name: "Claim this Buna" }).click(),
			b.getByRole("button", { name: "Claim this Buna" }).click(),
		])

		// The loser may first hear "someone is claiming right now" (the winner holds the lease), then
		// the page turns to "just claimed" as the install's status flips.
		const onboarding = /\/onboarding\/welcome$/
		const justClaimed = (page: Page) =>
			page.getByRole("heading", { name: "This Buna was just claimed" })
		const settled = async (page: Page) => {
			await expect
				.poll(async () => onboarding.test(page.url()) || (await justClaimed(page).isVisible()), {
					timeout: 30_000,
				})
				.toBe(true)
			return onboarding.test(page.url())
		}
		const [aWon, bWon] = await Promise.all([settled(a), settled(b)])
		expect([aWon, bWon].filter(Boolean)).toHaveLength(1)
		const loser = aWon ? b : a
		await expect(justClaimed(loser)).toBeVisible()
		await expect(loser.getByRole("button", { name: "Sign in" })).toBeVisible()
	} finally {
		await Promise.all([left.close(), right.close()])
	}
})
