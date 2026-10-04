import { expect, test } from "@playwright/test"

// The app boots: runtime config (public/config.js) loads before the bundle so a self-hoster's values
// exist when the app starts (ADR 0003), the shell renders its main landmark, and nothing logs an error.
test("the app boots into the shell, runtime config first, with no console errors", async ({
	page,
}) => {
	const errors: string[] = []
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text())
	})
	page.on("pageerror", (error) => errors.push(error.message))

	await page.goto("/")

	await expect(page.locator("#root main")).toBeAttached()
	const config = await page.evaluate(() => (window as { BUNA_CONFIG?: unknown }).BUNA_CONFIG)
	expect(typeof config).toBe("object")
	expect(errors).toEqual([])
})
