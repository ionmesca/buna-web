// The onboarding steps as the URL names them. Loads with the first chunk (the route file reads it), so
// it holds nothing else.

/** who: pick the agent. connect: the message to send it. table, food: who eats and what they can't,
 *  asked by Buna itself when it is the agent. choose: the dishes. kitchen: what is known now. */
export const ONBOARDING_STEPS = ["who", "connect", "table", "food", "choose", "kitchen"] as const

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]
