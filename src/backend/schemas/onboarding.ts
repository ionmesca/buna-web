// Edge parse for the reads onboarding uses whose backend return is `v.any()` (loose: unknown fields
// pass, missing optional ones default). Shapes follow the backend's convex/agent/onboarding.ts and
// native's OnboardingFirstSession.swift DTOs. The Onboarding package owns it.
import { z } from "zod/mini"

/** `agent/onboarding:getState`: a household with no meals and no chat is on its first session. */
export const onboardingStateSchema = z.looseObject({
	isFirstSession: z.boolean(),
	/** What was answered before there was a kitchen to set up, or that it was skipped. */
	quickSet: z._default(z.nullable(z.looseObject({ skipped: z.optional(z.boolean()) })), null),
})

export type OnboardingState = z.output<typeof onboardingStateSchema>
