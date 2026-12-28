// Social provider I/O is intercepted; every account/session and invite stays on the LOCAL lane.
import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { expect, test } from "@playwright/test"
import { LANES } from "./support/backend.ts"
import {
	hostedEdition,
	localInvite,
	localSocialReturn,
	startedSocialSignIn,
} from "./support/hosted-auth.ts"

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
	await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText(
		"Signing in didn't work",
	)
	await expect(page.getByRole("button", { name: "Continue with Apple" })).toBeEnabled()
	await localSocialReturn(page, "apple", next)
	await page.getByRole("button", { name: "Continue with Apple" }).click()
	await expect(page).toHaveURL(new RegExp(`/join\\?token=${invite.token}$`))
	await expect(page.getByRole("button", { name: "Use another account" })).toBeVisible()
})

test("an expired return stays busy, explains the failure and retries the same invite", async ({
	page,
}) => {
	const invite = await localInvite()
	const next = `/join?token=${encodeURIComponent(invite.token)}`
	await hostedEdition(page)
	let release: () => void = () => {}
	const held = new Promise<void>((resolve) => {
		release = resolve
	})
	const verify = `${LANES.seeded.site}/api/auth/cross-domain/one-time-token/verify`
	await page.route(verify, async (route) => {
		await held
		await route.fulfill({ status: 401, json: { code: "EXPIRED" } })
	})
	try {
		await startedSocialSignIn(page)
		await page.goto(`/sign-in?next=${encodeURIComponent(next)}&ott=local-expired`)
		await expect(page.getByRole("button", { name: "Continue with Apple" })).toBeDisabled()
		await expect(page.getByRole("button", { name: "Continue with Google" })).toBeDisabled()
	} finally {
		release()
	}
	await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveText(
		"That sign-in didn't finish. Try again.",
	)
	await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent(next)}`)
	await page.unroute(verify)
	await localSocialReturn(page, "google", next)
	await page.getByRole("button", { name: "Continue with Google" }).click()
	await expect(page).toHaveURL(new RegExp(`/join\\?token=${invite.token}$`))
	await expect(page.getByRole("button", { name: "Use another account" })).toBeVisible()
})

test("a stalled return releases the controls after 15 seconds and can retry the invite", async ({
	page,
}) => {
	const invite = await localInvite()
	const next = `/join?token=${encodeURIComponent(invite.token)}`
	await hostedEdition(page)
	await page.clock.install()
	const verify = `${LANES.seeded.site}/api/auth/cross-domain/one-time-token/verify`
	let release: () => void = () => {}
	const held = new Promise<void>((resolve) => {
		release = resolve
	})
	await page.route(verify, async (route) => {
		await held
		await route.fulfill({ status: 401, json: { code: "EXPIRED" } }).catch(() => {})
	})
	try {
		await startedSocialSignIn(page)
		await page.goto(`/sign-in?next=${encodeURIComponent(next)}&ott=local-stalled`)
		await expect(page.getByRole("button", { name: "Continue with Apple" })).toBeDisabled()
		await page.clock.fastForward(15_000)
		await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveText(
			"That sign-in didn't finish. Try again.",
		)
		await expect(page.getByRole("button", { name: "Continue with Apple" })).toBeEnabled()
		await expect(page.getByRole("button", { name: "Continue with Google" })).toBeEnabled()
		await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent(next)}`)
	} finally {
		release()
	}
	await page.unroute(verify)
	await page.reload()
	await expect(page.getByRole("button", { name: "Continue with Apple" })).toBeEnabled()
	await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent(next)}`)
	await localSocialReturn(page, "apple", next)
	await page.getByRole("button", { name: "Continue with Apple" }).click()
	await expect(page).toHaveURL(new RegExp(`/join\\?token=${invite.token}$`))
	await expect(page.getByRole("button", { name: "Use another account" })).toBeVisible()
})

test("a return link this tab did not start is dropped: no sign-in, and a nudge to try again", async ({
	page,
}) => {
	await hostedEdition(page)
	let exchanged = false
	await page.route(
		`${LANES.seeded.site}/api/auth/cross-domain/one-time-token/verify`,
		async (route) => {
			exchanged = true
			await route.fulfill({ status: 401, json: { code: "EXPIRED" } })
		},
	)
	await page.goto("/sign-in?next=%2Flibrary&ott=local-sent-link")
	await expect(page).toHaveURL("/sign-in?next=%2Flibrary")
	await expect(page.getByRole("button", { name: "Continue with Google" })).toBeEnabled()
	await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveText(
		"That sign-in didn't finish. Try again.",
	)
	expect(exchanged).toBe(false)
})

for (const failure of ["empty", "network", "session"] as const) {
	test(`a ${failure} return failure offers a retry with next intact`, async ({ page }) => {
		await hostedEdition(page)
		await page.route(
			`${LANES.seeded.site}/api/auth/cross-domain/one-time-token/verify`,
			async (route) => {
				if (failure === "network") return route.abort("failed")
				await route.fulfill({
					json: failure === "empty" ? {} : { session: { token: "local-invalid" } },
				})
			},
		)
		if (failure === "session")
			await page.route(`${LANES.seeded.site}/api/auth/get-session`, async (route) => {
				await route.fulfill({ status: 503, json: { code: "UNAVAILABLE" } })
			})
		await startedSocialSignIn(page)
		await page.goto("/sign-in?next=%2Flibrary&ott=local-failed")
		await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveText(
			"That sign-in didn't finish. Try again.",
		)
		await expect(page).toHaveURL("/sign-in?next=%2Flibrary")
		await expect(page.getByRole("button", { name: "Continue with Apple" })).toBeEnabled()
		await expect(page.getByRole("button", { name: "Continue with Google" })).toBeEnabled()
	})
}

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
	test.skip(!destination || info.project.name !== "desktop-chromium", "Opt-in review frames")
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
								name: screen === "sign-in" ? "Your kitchen, planned" : `Join ${invite.name}`,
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

test("hosted failed-return visual review frames", async ({ page }, info) => {
	const destination = process.env.HOSTED_AUTH_SHOTS_DIR
	test.skip(!destination || info.project.name !== "desktop-chromium", "Opt-in review frames")
	if (!destination) return
	mkdirSync(destination, { recursive: true })
	await hostedEdition(page)
	await startedSocialSignIn(page)
	await page.route(
		`${LANES.seeded.site}/api/auth/cross-domain/one-time-token/verify`,
		async (route) => {
			await route.fulfill({ status: 401, json: { code: "EXPIRED" } })
		},
	)
	for (const viewport of [
		{ width: 390, height: 844 },
		{ width: 1280, height: 800 },
	]) {
		await page.setViewportSize(viewport)
		for (const scheme of ["light", "dark"] as const) {
			await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
			await page.goto("/sign-in?next=%2Fjoin%3Ftoken%3Dfixture-invite&ott=local-expired")
			await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveText(
				"That sign-in didn't finish. Try again.",
			)
			await expect(page.getByRole("button", { name: "Continue with Apple" })).toBeEnabled()
			await page.evaluate(async () => {
				await document.fonts.ready
				window.scrollTo(0, 0)
			})
			await page.screenshot({
				path: join(
					destination,
					`sign-in-hosted-error-${viewport.width}x${viewport.height}-${scheme}.png`,
				),
				animations: "disabled",
			})
		}
	}
})
