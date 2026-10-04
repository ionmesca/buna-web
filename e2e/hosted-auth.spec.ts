// Social provider I/O is intercepted; every account/session and invite stays on the LOCAL lane.
import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { expect, test } from "@playwright/test"
import { hostedEdition, localInvite, localSocialReturn } from "./support/hosted-auth.ts"

const SIGNED_OUT = { cookies: [], origins: [] }
test.use({ storageState: SIGNED_OUT })
test.describe.configure({ timeout: 45_000 })

for (const provider of ["apple", "google"] as const) {
	test(`${provider} returns through the cross-domain session and lands on next`, async ({
		page,
	}) => {
		await hostedEdition(page)
		await localSocialReturn(page, provider, "/library")
		await page.goto("/sign-in?next=%2Flibrary")
		await page
			.getByRole("button", { name: `Continue with ${provider === "apple" ? "Apple" : "Google"}` })
			.click()
		await expect(page).toHaveURL(/\/library$/)
		await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible()
		await page.reload()
		await expect(page).toHaveURL(/\/library$/)
		await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible()
	})
}

test("social sign-in from an invite returns to that invite with a completed session", async ({
	page,
}) => {
	const invite = await localInvite()
	const next = `/join?token=${encodeURIComponent(invite.token)}`
	await hostedEdition(page)
	await localSocialReturn(page, "google", next)
	await page.goto(next)
	await page.getByRole("button", { name: "Continue with Google" }).click()
	await expect(page).toHaveURL(new RegExp(`/join\\?token=${invite.token}$`))
	await expect(page.getByRole("button", { name: "Use another account" })).toBeVisible()
	await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0)
})

test("provider cancellation keeps the invite destination and gives a retry", async ({ page }) => {
	const invite = await localInvite()
	const next = `/join?token=${encodeURIComponent(invite.token)}`
	await hostedEdition(page)
	await page.goto(`/sign-in?next=${encodeURIComponent(next)}&authError=1`)
	await expect(page.getByRole("alert")).toContainText("Signing in didn't work")
	await expect(page.getByRole("button", { name: "Continue with Apple" })).toBeEnabled()
	await localSocialReturn(page, "apple", next)
	await page.getByRole("button", { name: "Continue with Apple" }).click()
	await expect(page).toHaveURL(new RegExp(`/join\\?token=${invite.token}$`))
	await expect(page.getByRole("button", { name: "Use another account" })).toBeVisible()
})

test("self-host sign-in and invite keep their existing password forms", async ({ page }) => {
	await page.goto("/sign-in")
	await expect(page.getByLabel("Password", { exact: true })).toBeVisible()
	await expect(page.getByRole("button", { name: /Continue with (Apple|Google)/ })).toHaveCount(0)
	const invite = await localInvite()
	await page.goto(`/join?token=${encodeURIComponent(invite.token)}`)
	await expect(page.getByLabel("Your name", { exact: true })).toBeVisible()
	await expect(page.getByLabel("Password", { exact: true })).toBeVisible()
	await expect(page.getByRole("button", { name: /Continue with (Apple|Google)/ })).toHaveCount(0)
})

test("hosted auth visual review frames", async ({ browser }, info) => {
	const destination = process.env.HOSTED_AUTH_SHOTS_DIR
	test.skip(!destination || info.project.name !== "desktop-chromium", "Opt-in Lead review frames")
	test.setTimeout(120_000)
	if (!destination) return
	mkdirSync(destination, { recursive: true })
	const invite = await localInvite()
	for (const edition of ["hosted", "self-host"] as const) {
		const context = await browser.newContext({
			storageState: SIGNED_OUT,
			baseURL: "http://localhost:5173",
		})
		try {
			const page = await context.newPage()
			if (edition === "hosted") await hostedEdition(page)
			for (const viewport of [
				{ width: 390, height: 844 },
				{ width: 1280, height: 800 },
				{ width: 1440, height: 900 },
			]) {
				await page.setViewportSize(viewport)
				for (const scheme of ["light", "dark"] as const) {
					await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
					for (const [screen, path] of [
						["sign-in", "/sign-in"],
						["join", `/join?token=${encodeURIComponent(invite.token)}`],
					] as const) {
						await page.goto(path)
						await expect(
							page.getByRole("heading", {
								name: screen === "sign-in" ? "Buna" : `Join ${invite.name}`,
								exact: true,
							}),
						).toBeVisible()
						await expect(
							page.getByRole("button", {
								name:
									edition === "hosted"
										? "Continue with Apple"
										: screen === "sign-in"
											? "Sign in"
											: "Join",
								exact: true,
							}),
						).toBeVisible()
						await page.evaluate(async () => {
							await document.fonts.ready
							window.scrollTo(0, 0)
						})
						await page.screenshot({
							path: join(
								destination,
								`${screen}-${edition}-${viewport.width}x${viewport.height}-${scheme}.png`,
							),
							animations: "disabled",
						})
					}
				}
			}
		} finally {
			await context.close()
		}
	}
})
