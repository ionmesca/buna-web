import { expect, test } from "@playwright/test"

// P0.1 acceptance: the empty app boots with no backend. Runtime config (public/config.js) must load
// before the bundle so a self-hoster's values exist when the app starts (ADR 0003).
test("the app boots to a blank page, runtime config first, with no console errors", async ({
	page,
}) => {
	const errors: string[] = []
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text())
	})
	page.on("pageerror", (error) => errors.push(error.message))

	await page.goto("/")

	await expect(page.locator("#root main")).toBeAttached()
	await expect(page.locator("#root")).toHaveText("")
	const config = await page.evaluate(() => (window as { BUNA_CONFIG?: unknown }).BUNA_CONFIG)
	expect(config).toEqual({})
	expect(errors).toEqual([])
})
