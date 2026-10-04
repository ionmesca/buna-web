/**
 * Onboarding: a new household's first run, ending in a first plan.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S2. Words: CONTEXT.md.
 *
 * Onboarding is a lazy room: this file and actions/ load with the first chunk, so they hold
 * metadata and small pure helpers only. Reads and screens load with the room.
 */
import { planMyMeals, setUpHousehold, skipOnboarding, suggestFirstMeals } from "./actions"

/** Every Onboarding action, for the catalogue (src/app/catalog.ts). */
export const onboardingActions = [
	setUpHousehold,
	suggestFirstMeals,
	planMyMeals,
	skipOnboarding,
] as const

export { ONBOARDING_STEPS, type OnboardingStep, stepperPosition } from "./status"

/** The onboarding screens, loaded with the room (never in the first chunk). */
export const loadOnboardingScreen = () => import("./ui/OnboardingScreen")
