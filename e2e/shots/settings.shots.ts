// Settings' review shots on the seeded lane (S10), as Ana, who also owns this Buna: the Settings
// list (phone), General, Account, This Buna's Setup and AI and keys, and the Shortcuts sheet (a
// desktop sheet; phones have no single-letter keys). Nothing here writes.
import { expect, type Page } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"

const desktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 700

/** The section is on screen, its reads have landed and, on desktop, the owner's nav is complete. */
const section = (name: string) => async (page: Page) => {
	await expect(page.locator(`[data-settings="${name}"]`)).toBeVisible()
	await expect(page.locator("[aria-busy=true]")).toHaveCount(0)
	if (desktop(page) || name === "root")
		await expect(page.getByRole("link", { name: /AI and keys/ })).toBeVisible()
}

export const shots: Shot[] = [
	{ name: "settings-home", path: "/settings", only: "phone", setup: section("root") },
	{ name: "settings-general", path: "/settings/general", setup: section("general") },
	{
		name: "settings-account",
		path: "/settings/account",
		setup: async (page) => {
			await section("account")(page)
			await expect(page.getByText("ana@anas-kitchen.test").first()).toBeVisible()
		},
	},
	{ name: "settings-setup", path: "/settings/setup", setup: section("setup") },
	{ name: "settings-keys", path: "/settings/keys", setup: section("keys") },
	{
		name: "settings-shortcuts",
		path: "/settings/keyboard",
		only: "desktop",
		setup: async (page) => {
			await section("keyboard")(page)
			await page.getByRole("button", { name: /, household menu$/ }).click()
			await page.getByRole("menuitem", { name: "Shortcuts" }).click()
			await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible()
		},
	},
]
