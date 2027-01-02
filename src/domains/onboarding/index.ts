/**
 * Onboarding: a new household's first run. Pick the agent that plans, let it set up the kitchen (or
 * answer Buna's own two questions), choose the dishes everyone would eat, and land on a first plan.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S2. Words: CONTEXT.md.
 *
 * Onboarding is a lazy room: this file and actions/ load with the first chunk, so they hold
 * metadata and small pure helpers only. Reads and screens load with the room.
 */
import {
	addTastes,
	changePerson,
	chooseDinners,
	keepHabit,
	removePerson,
	setUpKitchen,
	skipOnboarding,
} from "./actions"

/** Every Onboarding action, for the catalogue (src/app/catalog.ts). */
export const onboardingActions = [
	setUpKitchen,
	chooseDinners,
	changePerson,
	removePerson,
	keepHabit,
	addTastes,
	skipOnboarding,
] as const

/** Buna's dishes for this household, and what it knows of its kitchen: the Plan offers and asks by them. */
export { useBoard, useKitchen } from "./data"
export { ONBOARDING_STEPS, type OnboardingStep } from "./status"

/** The onboarding screens, loaded with the room (never in the first chunk). */
export const loadOnboardingScreen = () => import("./ui/OnboardingScreen")
