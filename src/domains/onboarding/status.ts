// The onboarding steps as the URL names them, and the plain stepper's position. Loads with the
// first chunk (the route file reads it), so it holds nothing else.

/** The onboarding steps, in order, as the URL names them (`/onboarding/$step`). */
export const ONBOARDING_STEPS = ["welcome", "table", "cooking", "plan", "list"] as const

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]

/** The plain stepper's position: Welcome has none; the table and its details share step one. */
export function stepperPosition(step: OnboardingStep): { at: number; of: 3 } | null {
	if (step === "welcome") return null
	return { at: step === "plan" ? 2 : step === "list" ? 3 : 1, of: 3 }
}
