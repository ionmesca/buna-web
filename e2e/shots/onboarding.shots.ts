/**
 * Onboarding's review shots on the seeded lane (S2), by deep link. Only the steps that write
 * nothing: the first-plan and list steps would ask the seeded household's agent for a plan, so
 * their states are shot on the fake backend instead (`VITE_S2_SHOTS`, in
 * `src/domains/onboarding/ui/OnboardingScreen.browser.test.tsx`).
 */
import type { Page } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"

const TABLE = "Me, Sam, Mia and Leo. Sam’s late on Thursdays."

/** Open a step with a draft already said, as a reload in the same tab would. */
const withDraft = (draft: object) => async (page: Page) => {
	await page.evaluate(
		(value) => sessionStorage.setItem("buna.onboarding.draft", value),
		JSON.stringify(draft),
	)
	await page.reload()
	await page.getByRole("heading", { level: 1 }).waitFor()
}

export const shots: Shot[] = [
	{ name: "onboarding-welcome", path: "/onboarding/welcome" },
	{ name: "onboarding-table", path: "/onboarding/table" },
	{ name: "onboarding-table-typed", path: "/onboarding/table", setup: withDraft({ text: TABLE }) },
	{ name: "onboarding-cooking", path: "/onboarding/cooking", setup: withDraft({ text: TABLE }) },
	{
		name: "onboarding-cooking-keep-off",
		path: "/onboarding/cooking",
		setup: async (page) => {
			await withDraft({
				text: TABLE,
				picks: [
					{ item: "Peanuts", who: "Everyone" },
					{ item: "Sesame", who: "Mia" },
				],
			})(page)
			await page.getByRole("radio", { name: "Mia" }).check({ force: true })
		},
	},
]
