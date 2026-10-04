/**
 * Onboarding's review shots on the seeded lane (S2), by deep link. Only the steps that write
 * nothing: the first-plan and list steps would ask the seeded household's agent for a plan, so
 * their states are shot on the fake backend instead (`VITE_S2_SHOTS`, in
 * `src/domains/onboarding/ui/OnboardingScreen.browser.test.tsx`).
 */
import type { Page } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"

const TABLE = "Me, Sam, Mia and Leo. Sam’s late on Thursdays."

async function sayTheTable(page: Page) {
	await page.getByRole("textbox", { name: "Tell Buna who’s at the table" }).fill(TABLE)
}

async function onToCooking(page: Page) {
	await sayTheTable(page)
	await page.getByRole("button", { name: "Send" }).click()
	await page.getByRole("heading", { name: "Cooking for four" }).waitFor()
}

export const shots: Shot[] = [
	{ name: "onboarding-welcome", path: "/onboarding/welcome" },
	{ name: "onboarding-table", path: "/onboarding/table" },
	{ name: "onboarding-table-typed", path: "/onboarding/table", setup: sayTheTable },
	{ name: "onboarding-cooking", path: "/onboarding/table", setup: onToCooking },
	{
		name: "onboarding-cooking-keep-off",
		path: "/onboarding/table",
		setup: async (page) => {
			await onToCooking(page)
			await page.getByRole("button", { name: "Peanuts" }).click()
			await page.getByRole("radio", { name: "Mia" }).check({ force: true })
			await page.getByRole("button", { name: "More" }).click()
			await page.getByRole("button", { name: "Sesame" }).click()
		},
	},
]
