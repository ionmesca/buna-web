// Onboarding's reads. The first plan's cards are read back from Chat (agent/chat:listMessages: the
// newest structured first-plan reply), so a reload mid-onboarding shows the same cards, live, with
// accepted ones marked; the step itself lives in the URL.
import { api, type Loadable, type QuerySpec, querySpec, useBackendQuery } from "@/backend"
import {
	catalogStatsSchema,
	chatMessagesSchema,
	FIRST_PLAN_MODEL,
	type HouseListItem,
	houseListSchema,
	type OnboardingState,
	onboardingStateSchema,
	preflightSchema,
	type RecommendationCard,
	recommendationCardSchema,
} from "@/backend/schemas/onboarding"
import type { PlanSources } from "./rules"

export type { HouseListItem, OnboardingState, RecommendationCard }

export interface FirstPlanTurn {
	runId: string
	cards: RecommendationCard[]
}

/** The newest structured first-plan reply in Chat, or null when there is none. */
export function latestFirstPlanTurn(raw: unknown): FirstPlanTurn | null {
	const { messages } = chatMessagesSchema.parse(raw)
	const reply = messages
		.filter((message) => message.role === "assistant" && message.model === FIRST_PLAN_MODEL)
		.at(-1)
	if (!reply) return null
	const cards = reply.results
		.map((result) => recommendationCardSchema.safeParse(result))
		.flatMap((parsed) => (parsed.success ? [parsed.data] : []))
		.filter((card) => card.kind === "recipe_recommendation")
	return { runId: reply.runId ?? reply.id, cards }
}

export const onboardingStateSpec = (): QuerySpec<OnboardingState> =>
	querySpec(api.agent.onboarding.getState, {}, (raw) => onboardingStateSchema.parse(raw))

export const firstPlanTurnSpec = (): QuerySpec<FirstPlanTurn | null> =>
	querySpec(api.agent.chat.listMessages, { limit: 50 }, latestFirstPlanTurn)

const recipeCountSpec = () => querySpec(api.recipes.count, {}, (raw) => Number(raw) || 0)
const catalogSpec = () =>
	querySpec(api.catalog.stats, {}, (raw) => catalogStatsSchema.parse(raw).total)
const webSearchSpec = () =>
	querySpec(
		api.agent.preflight.getAgentPreflight,
		{},
		(raw) => preflightSchema.parse(raw).webSearch.configured,
	)

/** Whether this household's first session is still open, and what it answered so far. */
export function useOnboardingState(): Loadable<OnboardingState> {
	return useBackendQuery(onboardingStateSpec())
}

/** The cards of the newest first-plan suggestion, live. */
export function useFirstPlanTurn(): Loadable<FirstPlanTurn | null> {
	return useBackendQuery(firstPlanTurnSpec())
}

/** Several loadables as one: an error wins (Retry retries them all), then loading, then ready. */
export function allReady<T extends unknown[]>(
	parts: { [K in keyof T]: Loadable<T[K]> },
): Loadable<T> {
	const failed = parts.find((part) => part.status === "error")
	if (failed?.status === "error")
		return {
			status: "error",
			error: failed.error,
			retry: () => {
				for (const part of parts) if (part.status === "error") part.retry()
			},
		}
	if (parts.some((part) => part.status !== "ready")) return { status: "loading" }
	const ready = parts as Array<{ status: "ready"; data: unknown; reconnecting: boolean }>
	return {
		status: "ready",
		data: ready.map((part) => part.data) as T,
		reconnecting: ready.some((part) => part.reconnecting),
	}
}

/** What a first plan can draw from: the household's recipes, the shared catalog, web search. */
export function usePlanSources(): Loadable<PlanSources> {
	const recipes = useBackendQuery(recipeCountSpec())
	const catalog = useBackendQuery(catalogSpec())
	const webSearch = useBackendQuery(webSearchSpec())
	const all = allReady<[number, number, boolean]>([recipes, catalog, webSearch])
	if (all.status !== "ready") return all
	const [householdRecipes, catalogDinners, search] = all.data
	return {
		status: "ready",
		data: { householdRecipes, catalogDinners, webSearch: search },
		reconnecting: all.reconnecting,
	}
}

const houseListSpec = () =>
	querySpec(api.shoppingLists.getActiveListByHousehold, {}, (raw) => houseListSchema.parse(raw))

/** The household's active Shopping list, as the last step shows it. */
export function useHouseList(): Loadable<HouseListItem[]> {
	return useBackendQuery(houseListSpec())
}
