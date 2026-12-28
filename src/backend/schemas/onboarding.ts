// Edge parse for the reads onboarding uses whose backend return is `v.any()` (loose: unknown fields
// pass, missing optional ones default). Shapes follow the backend's convex/agent/onboarding.ts and
// native's OnboardingFirstSession.swift DTOs. The Onboarding package owns it.
import { z } from "zod/mini"

const quickSetSchema = z.looseObject({
	vegetarian: z.optional(z.boolean()),
	vegan: z.optional(z.boolean()),
	excludeAllergens: z._default(z.array(z.string()), []),
	excludeIngredients: z._default(z.array(z.string()), []),
	headcount: z.optional(z.number()),
	skipped: z._default(z.boolean(), false),
})

/** `agent/onboarding:getState`: a household with no meals and no chat is on its first session. */
export const onboardingStateSchema = z.looseObject({
	isFirstSession: z.boolean(),
	quickSet: z._default(z.nullable(quickSetSchema), null),
})

export type OnboardingState = z.output<typeof onboardingStateSchema>
