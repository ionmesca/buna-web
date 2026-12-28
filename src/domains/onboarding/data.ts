// Onboarding's reads: the kitchen as its agent or its people set it up, live (the connect step fills in
// while the agent works), and the dishes to choose the first dinners from.
import { api, type Loadable, querySpec, useBackendQuery } from "@/backend"
import {
	type BoardDish,
	boardSchema,
	type Kitchen,
	type KitchenPerson,
	kitchenSchema,
} from "@/backend/schemas/kitchen"
import { type OnboardingState, onboardingStateSchema } from "@/backend/schemas/onboarding"

export type { BoardDish, Kitchen, KitchenPerson }

const kitchenSpec = querySpec(api.kitchen.get, {}, (raw) => kitchenSchema.parse(raw))
const boardSpec = querySpec(api.kitchen.board, {}, (raw) => boardSchema.parse(raw).dishes)
const stateSpec = querySpec(api.agent.onboarding.getState, {}, (raw) =>
	onboardingStateSchema.parse(raw),
)

export const useKitchen = (): Loadable<Kitchen> => useBackendQuery(kitchenSpec)

export const useBoard = (): Loadable<BoardDish[]> => useBackendQuery(boardSpec)

/** Whether this household's first session is still open, and what it answered so far. */
export const useOnboardingState = (): Loadable<OnboardingState> => useBackendQuery(stateSpec)
