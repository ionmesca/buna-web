/**
 * The seeded household has been through onboarding (S1, Lead ruling 2026-10-04). Without this, the
 * session gate sends a household with no meal, no chat message and no onboarding answer to
 * /onboarding/welcome, and every signed-in spec would land there.
 *
 * It takes the one public path that records an onboarding answer, the Skip turn:
 * `agent/onboarding:submitStructuredTurn { skipped: true, horizonDays: 1 }`. A deterministic
 * mutation (no model, nothing scheduled). On the seeded lane it writes:
 *   - one `agentOnboardingProfiles` row for the household (skipped: true, no diet, no allergens);
 *   - one chat pair in the current session: the user's skip turn, then the assistant's reply
 *     (model "deterministic/catalog-v1");
 *   - at most one `agentRecommendations` card (status "recommended", dinner, today): for the
 *     household's alphabetically first eligible recipe if a seeder before this one added recipes,
 *     else for one catalog recipe, which is then copied into the household's recipes. The reset
 *     lane has no catalog, so with no seeded recipes there is no card and no new recipe.
 * Order 99: after the library, plan and shopping seeders, so it never changes what they seed.
 */
import type { Seeder } from "./index.ts"

export const seeder: Seeder = {
	name: "session: onboarding answered (Skip)",
	order: 99,
	async seed({ session, log }) {
		const state = await session.query<{ quickSet: unknown }>("agent/onboarding:getState")
		if (state.quickSet !== null) {
			log("onboarding already answered")
			return
		}
		const turn = await session.mutation<{ results?: unknown[] }>(
			"agent/onboarding:submitStructuredTurn",
			{ skipped: true, horizonDays: 1 },
		)
		log(`onboarding answered with Skip, ${turn.results?.length ? "one card" : "no card"}`)
	},
}
