// Edge parse for the reads and writes onboarding uses whose backend return is `v.any()` (loose:
// unknown fields pass, missing optional ones default). Shapes follow the backend's
// convex/agent/onboarding.ts, agent/chat.ts listMessages, context/docs.ts, agent/preflight.ts and
// catalog.ts stats, and native's OnboardingFirstSession.swift DTOs. The Onboarding package owns it.
import { z } from "zod"

const quickSetSchema = z.looseObject({
	vegetarian: z.boolean().optional(),
	vegan: z.boolean().optional(),
	excludeAllergens: z.array(z.string()).default([]),
	excludeIngredients: z.array(z.string()).default([]),
	headcount: z.number().optional(),
	skipped: z.boolean().default(false),
})

/** `agent/onboarding:getState`: a household with no meals and no chat is on its first session. */
export const onboardingStateSchema = z.looseObject({
	isFirstSession: z.boolean(),
	quickSet: quickSetSchema.nullable().default(null),
})

export type OnboardingState = z.output<typeof onboardingStateSchema>

/** One recommendation card (`AgentResultData` of kind `recipe_recommendation`). */
export const recommendationCardSchema = z
	.looseObject({
		id: z.string(),
		runId: z.string().optional(),
		kind: z.string(),
		state: z.string(),
		title: z.string(),
		subtitle: z.string().optional(),
		reason: z.string().optional(),
		imageUrl: z.string().optional(),
		recipeId: z.string().optional(),
		recipeSlug: z.string().optional(),
		date: z.string().optional(),
		mealType: z.string().optional(),
	})
	.transform((card) => ({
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
	}))

export type RecommendationCard = z.output<typeof recommendationCardSchema>

/** `agent/onboarding:submitStructuredTurn`'s answer: the run, Buna's line and the cards. */
export const firstPlanTurnSchema = z.looseObject({
	runId: z.string(),
	reply: z.string().default(""),
	results: z.array(recommendationCardSchema).default([]),
})

/** The model name the backend stamps on the structured first-plan reply (`deterministic/catalog-v1`). */
export const FIRST_PLAN_MODEL = "deterministic/catalog-v1"

const chatMessageSchema = z.looseObject({
	id: z.string(),
	role: z.string(),
	model: z.string().optional(),
	runId: z.string().optional(),
	content: z.string().default(""),
	results: z.array(z.unknown()).default([]),
	createdAt: z.number().default(0),
})

/** `agent/chat:listMessages`, only as far as onboarding reads it. */
export const chatMessagesSchema = z.looseObject({
	messages: z.array(chatMessageSchema).default([]),
})

const contextDocSchema = z.looseObject({
	kind: z.enum(["safety", "people", "household", "now"]),
	content: z.string().default(""),
	version: z.number(),
})

/** `context/docs:read_context`: the four household documents with their versions. */
export const contextDocsSchema = z.looseObject({ docs: z.array(contextDocSchema) })

export type ContextDoc = z.output<typeof contextDocSchema>

/** `agent/preflight:getAgentPreflight`: only whether the agent can search the web. */
export const preflightSchema = z.looseObject({
	webSearch: z.looseObject({ configured: z.boolean() }).default({ configured: false }),
})

/** `catalog:stats`: how many approved dinners the shared catalog holds. */
export const catalogStatsSchema = z.looseObject({ total: z.number().default(0) })

const sourceTitle = z
	.looseObject({
		recipeTitle: z.string().optional(),
		origin: z.looseObject({ recipeTitle: z.string().optional() }).optional(),
	})
	.transform((source) => source.recipeTitle ?? source.origin?.recipeTitle)

const houseListItemSchema = z
	.looseObject({
		_id: z.string(),
		name: z.string(),
		displayName: z.string().optional(),
		checked: z.boolean().default(false),
		recipeSources: z.array(sourceTitle).default([]),
		sources: z.array(sourceTitle).default([]),
	})
	.transform((item) => ({
		id: item._id,
		name: item.displayName ?? item.name,
		checked: item.checked,
		recipes: [...new Set([...item.recipeSources, ...item.sources].filter(Boolean))] as string[],
	}))

/** `shoppingLists:getActiveListByHousehold`, as far as the "One list for the house" step reads it. */
export const houseListSchema = z
	.looseObject({ items: z.array(houseListItemSchema).default([]) })
	.nullable()
	.transform((answer) => answer?.items ?? [])

export type HouseListItem = z.output<typeof houseListItemSchema>
