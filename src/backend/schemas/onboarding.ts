// Edge parse for the reads and writes onboarding uses whose backend return is `v.any()` (loose:
// unknown fields pass, missing optional ones default). Shapes follow the backend's
// convex/agent/onboarding.ts, agent/chat.ts listMessages, context/docs.ts, agent/preflight.ts and
// catalog.ts stats, and native's OnboardingFirstSession.swift DTOs. The Onboarding package owns it.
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

/** One recommendation card (`AgentResultData` of kind `recipe_recommendation`). */
export const recommendationCardSchema = z.pipe(
	z.looseObject({
		id: z.string(),
		runId: z.optional(z.string()),
		kind: z.string(),
		state: z.string(),
		title: z.string(),
		subtitle: z.optional(z.string()),
		reason: z.optional(z.string()),
		imageUrl: z.optional(z.string()),
		recipeId: z.optional(z.string()),
		recipeSlug: z.optional(z.string()),
		date: z.optional(z.string()),
		mealType: z.optional(z.string()),
	}),
	z.transform((card) => ({
		id: card.id,
		title: card.title,
		state: card.state,
		date: card.date,
		mealType: card.mealType ?? "dinner",
		recipeId: card.recipeId,
		recipeSlug: card.recipeSlug,
		imageUrl: card.imageUrl,
		reason: card.reason,
		kind: card.kind,
	})),
)

export type RecommendationCard = z.output<typeof recommendationCardSchema>

/** `agent/onboarding:submitStructuredTurn`'s answer: the run, Buna's line and the cards. */
export const firstPlanTurnSchema = z.looseObject({
	runId: z.string(),
	reply: z._default(z.string(), ""),
	results: z._default(z.array(recommendationCardSchema), []),
})

/** The model name the backend stamps on the structured first-plan reply (`deterministic/catalog-v1`). */
export const FIRST_PLAN_MODEL = "deterministic/catalog-v1"

const chatMessageSchema = z.looseObject({
	id: z.string(),
	role: z.string(),
	model: z.optional(z.string()),
	runId: z.optional(z.string()),
	content: z._default(z.string(), ""),
	results: z._default(z.array(z.unknown()), []),
	createdAt: z._default(z.number(), 0),
})

/** `agent/chat:listMessages`, only as far as onboarding reads it. */
export const chatMessagesSchema = z.looseObject({
	messages: z._default(z.array(chatMessageSchema), []),
})

const contextDocSchema = z.looseObject({
	kind: z.enum(["safety", "people", "household", "now"]),
	content: z._default(z.string(), ""),
	version: z.number(),
})

/** `context/docs:read_context`: the four household documents with their versions. */
export const contextDocsSchema = z.looseObject({ docs: z.array(contextDocSchema) })

export type ContextDoc = z.output<typeof contextDocSchema>

/** `agent/preflight:getAgentPreflight`: only whether the agent can search the web. */
export const preflightSchema = z.looseObject({
	webSearch: z._default(z.looseObject({ configured: z.boolean() }), { configured: false }),
})

/** `catalog:stats`: how many approved dinners the shared catalog holds. */
export const catalogStatsSchema = z.looseObject({ total: z._default(z.number(), 0) })

const sourceTitle = z.pipe(
	z.looseObject({
		recipeTitle: z.optional(z.string()),
		origin: z.optional(z.looseObject({ recipeTitle: z.optional(z.string()) })),
	}),
	z.transform((source) => source.recipeTitle ?? source.origin?.recipeTitle),
)

const houseListItemSchema = z.pipe(
	z.looseObject({
		_id: z.string(),
		name: z.string(),
		displayName: z.optional(z.string()),
		checked: z._default(z.boolean(), false),
		recipeSources: z._default(z.array(sourceTitle), []),
		sources: z._default(z.array(sourceTitle), []),
	}),
	z.transform((item) => ({
		id: item._id,
		name: item.displayName ?? item.name,
		checked: item.checked,
		recipes: [...new Set([...item.recipeSources, ...item.sources].filter(Boolean))] as string[],
	})),
)

/** `shoppingLists:getActiveListByHousehold`, as far as the "One list for the house" step reads it. */
export const houseListSchema = z.pipe(
	z.nullable(z.looseObject({ items: z._default(z.array(houseListItemSchema), []) })),
	z.transform((answer) => answer?.items ?? []),
)

export type HouseListItem = z.output<typeof houseListItemSchema>
