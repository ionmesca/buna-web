/**
 * Onboarding's review shots on the seeded lane (S2), by deep link. Only the pages that write nothing;
 * every state of every page is a story (`src/domains/onboarding/ui/onboarding.stories.tsx`).
 */
import type { Page } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"

/**
 * The runner reuses one tab for every frame and scheme, and the draft lives in the tab's session, so
 * each shot first forgets what the last one said.
 */
async function fresh(page: Page) {
	await page.evaluate(() => {
		for (const key of Object.keys(sessionStorage))
			if (key.startsWith("buna.onboarding")) sessionStorage.removeItem(key)
	})
	await page.reload()
	await page.getByRole("heading", { level: 1 }).waitFor()
}

export const shots: Shot[] = [
	{ name: "onboarding-who", path: "/onboarding/who", setup: fresh },
	{
		name: "onboarding-connect",
		path: "/onboarding/who",
		setup: async (page) => {
			await fresh(page)
			await page.getByRole("button", { name: "Claude" }).click()
			await page.getByRole("heading", { name: "Send this to Claude" }).waitFor()
		},
	},
	{ name: "onboarding-choose", path: "/onboarding/choose", setup: fresh },
	{ name: "onboarding-kitchen", path: "/onboarding/kitchen", setup: fresh },
]
