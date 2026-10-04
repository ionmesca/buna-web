// Hosted auth's intentional visual baseline; fixtures only, no backend or provider traffic.
// Also refresh the Lead's review frames for both editions at the three requested sizes.
import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { expect, test } from "@playwright/test"

const destination = process.env.HOSTED_AUTH_SHOTS_DIR
const modes = [
	{ width: 390, height: 844, density: "comfortable" },
	{ width: 1280, height: 800, density: "compact" },
	{ width: 1440, height: 900, density: "compact" },
] as const

for (const edition of ["hosted", "self-host"] as const)
	for (const screen of ["sign-in", "join"] as const)
		for (const theme of ["light", "dark"] as const)
			for (const { width, height, density } of modes)
				test(`${edition} ${screen}, ${theme}, ${width} wide`, async ({ page }) => {
					const story = `session-hosted-sign-in--${edition}-${screen}`
					await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme })
					await page.setViewportSize({ width, height })
					await page.goto(
						`/iframe.html?id=${story}&viewMode=story&globals=theme:${theme};density:${density}`,
					)
					const apple = page.getByRole("button", { name: "Continue with Apple", exact: true })
					const google = page.getByRole("button", { name: "Continue with Google", exact: true })
					if (edition === "hosted") {
						await expect(apple).toBeVisible()
						await expect(google).toBeVisible()
						for (const button of [apple, google]) {
							const shape = await button.evaluate((element) => ({
								height: element.getBoundingClientRect().height,
								radius: Number.parseFloat(getComputedStyle(element).borderTopLeftRadius),
							}))
							expect(shape.radius).toBeGreaterThanOrEqual(shape.height / 2)
						}
						if (screen === "sign-in") {
							const primary = page.getByRole("button", { name: "Sign in", exact: true })
							const heights = await Promise.all(
								[apple, google, primary].map(
									async (button) => (await button.boundingBox())?.height,
								),
							)
							expect(new Set(heights).size).toBe(1)
							const divider = page.getByText("or", { exact: true })
							await expect(divider).toBeVisible()
							const lines = divider.locator("..").locator("[aria-hidden]")
							await expect(lines).toHaveCount(2)
							const label = await divider.boundingBox()
							for (const line of await lines.all()) {
								const box = await line.boundingBox()
								expect(box?.width).toBeGreaterThan(0)
								expect(
									Math.abs(
										(box?.y ?? 0) +
											(box?.height ?? 0) / 2 -
											(label?.y ?? 0) -
											(label?.height ?? 0) / 2,
									),
								).toBeLessThan(1)
							}
						}
					} else {
						await expect(page.getByLabel("Password", { exact: true })).toBeVisible()
						await expect(apple).toHaveCount(0)
					}
					await page.evaluate(async () => {
						await document.fonts.ready
						window.scrollTo(0, 0)
					})
					if (edition === "hosted" && width !== 1440)
						await expect(page).toHaveScreenshot(`${story}--${theme}-${width}.png`)
					if (destination) {
						mkdirSync(destination, { recursive: true })
						await page.screenshot({
							path: join(destination, `${screen}-${edition}-${width}x${height}-${theme}.png`),
							animations: "disabled",
						})
					}
				})
