// Edge parse for what Cook and Done read (backend returns are `v.any()`; loose: unknown fields pass,
// missing optional ones default). Shapes follow native RecipeDetailDTO.swift and PlanDTO.swift.
// Cook keeps its own narrow recipe shape rather than the Read page's, so neither room loads the
// other's code; the Recipe package may lift a shared one later (docs/decisions/2026-10-04-s7-*).
import { z } from "zod/mini"
import { kitchenToolsSchema } from "./kitchen-tools"
import { screenPicture } from "./screen-picture"

const num = z.number()
const readiness = z.pipe(
	z.optional(z.string()),
	z.transform((value) =>
		value === "extracted" || value === "needs_review" || value === "cook_ready" ? value : undefined,
	),
)

const timerSchema = z.looseObject({
	id: z.string(),
	label: z.string(),
	durationMinutes: num,
	durationMinutesMin: z.catch(z.optional(num), undefined),
})

const stepSchema = z.looseObject({
	text: z._default(z.string(), ""),
	timerMinutes: z.optional(num),
	timers: z.pipe(
		z.optional(z.array(z.unknown())),
		z.transform((list) =>
			(list ?? []).flatMap((t) => {
				const parsed = timerSchema.safeParse(t)
				return parsed.success ? [parsed.data] : []
			}),
		),
	),
	ingredientIndices: z.optional(z.array(num)),
	tip: z.optional(z.string()),
	imageUrl: z.optional(z.string()),
	section: z.catch(z.optional(z.string()), undefined),
})

const ingredientSchema = z.looseObject({
	raw: z.optional(z.string()),
	name: z.optional(z.string()),
	displayName: z.optional(z.string()),
	amount: z.optional(num),
	unit: z.optional(z.string()),
	unitNormalized: z.catch(z.optional(z.string()), undefined),
	notes: z.optional(z.string()),
	category: z.optional(z.string()),
	section: z.catch(z.optional(z.string()), undefined),
	imageUrl: z.optional(z.string()),
	amountEstimated: z.catch(z.optional(z.boolean()), undefined),
	weight: z.catch(
		z.optional(z.object({ grams: num, about: z.catch(z.optional(z.boolean()), undefined) })),
		undefined,
	),
})

const implicitUseSchema = z.looseObject({
	id: z.optional(z.string()),
	name: z.string(),
	stepIndex: num,
})

const ingredientUseSchema = z.looseObject({
	id: z.string(),
	ingredientIndex: num,
	stepIndex: num,
	amount: z.optional(num),
	unit: z.optional(z.string()),
	form: z.optional(z.string()),
	role: z.optional(z.string()),
})

const componentSchema = z.looseObject({ id: z.string(), name: z.string() })
const componentUseSchema = z.looseObject({ componentId: z.string(), stepIndex: num })

/** Keeps the entries that parse; one malformed use never hides the rest. */
const each = <T extends z.ZodMiniType>(schema: T) =>
	z.pipe(
		z.optional(z.array(z.unknown())),
		z.transform((list) =>
			(list ?? []).flatMap((item) => {
				const parsed = schema.safeParse(item)
				return parsed.success ? [parsed.data as z.output<T>] : []
			}),
		),
	)

const preparationSchema = z.looseObject({
	ingredientUses: each(ingredientUseSchema),
	components: each(componentSchema),
	componentUses: each(componentUseSchema),
	implicitUses: each(implicitUseSchema),
})

export const cookRecipeSchema = z.pipe(
	z.looseObject({
		_id: z.string(),
		title: z._default(z.string(), "Recipe"),
		imageUrl: z.optional(z.string()),
		displayUrl: z.catch(z.optional(z.string()), undefined),
		displaySourceUrl: z.catch(z.optional(z.string()), undefined),
		servings: z.optional(num),
		deletedAt: z.optional(num),
		importReadiness: readiness,
		timesMade: z.optional(num),
		steps: z._default(z.array(stepSchema), []),
		kitchenTools: kitchenToolsSchema,
		ingredients: z._default(z.array(ingredientSchema), []),
		preparation: z.catch(z.optional(preparationSchema), undefined),
		preparationStatus: z.catch(
			z.optional(
				z.looseObject({
					available: z.optional(z.boolean()),
					valid: z.optional(z.boolean()),
					stale: z.optional(z.boolean()),
				}),
			),
			undefined,
		),
	}),
	z.transform(({ preparation, preparationStatus: status, ...recipe }) => ({
		...recipe,
		...screenPicture(recipe),
		// Native usesFreshPreparation: the graph counts only while it is available, valid and not
		// stale against the recipe's text; otherwise a step falls back to its ingredientIndices.
		preparation:
			preparation && status?.available === true && status.valid === true && status.stale === false
				? preparation
				: undefined,
	})),
)

export type CookRecipe = z.output<typeof cookRecipeSchema>
export type CookStep = CookRecipe["steps"][number]
export type CookIngredient = CookRecipe["ingredients"][number]

/** `recipes:getById` answers null for a missing or foreign recipe; an archived one is not cooked. */
export const cookRecipeAnswer = z.pipe(
	z.nullable(cookRecipeSchema),
	z.transform((recipe) => (recipe?.deletedAt === undefined ? recipe : null)),
)

const dishSchema = z.looseObject({
	dishId: z.optional(z.string()),
	recipeId: z.optional(z.string()),
	title: z.optional(z.string()),
	status: z.optional(z.string()),
	// What the dish waiting behind this one shows. Odd values lose the picture or the time, never the dish.
	recipe: z.catch(
		z.optional(
			z.looseObject({
				imageUrl: z.catch(z.optional(z.string()), undefined),
				thumbUrl: z.catch(z.optional(z.string()), undefined),
				times: z.catch(z.optional(z.looseObject({ total: z.optional(num) })), undefined),
			}),
		),
		undefined,
	),
})

export const calendarSlotSchema = z.looseObject({
	_id: z.string(),
	_creationTime: z.optional(z.number()),
	updatedAt: z.optional(z.number()),
	date: z.optional(z.string()),
	mealType: z.optional(z.string()),
	status: z.string(),
	recipeId: z.optional(z.string()),
	title: z.optional(z.string()),
	dishes: z.optional(z.array(dishSchema)),
	dishesResolved: z.optional(z.array(dishSchema)),
	recipe: z.optional(z.looseObject({ title: z.optional(z.string()) })),
})

export type CalendarSlot = z.output<typeof calendarSlotSchema>

export const upcomingCalendarSchema = z.looseObject({
	slots: z.pipe(
		z.array(z.unknown()),
		z.transform((slots) =>
			slots.flatMap((slot) => {
				const parsed = calendarSlotSchema.safeParse(slot)
				return parsed.success ? [parsed.data] : []
			}),
		),
	),
})

const cookLogSchema = z.looseObject({
	_id: z.string(),
	eventType: z.string(),
	occurredAt: num,
	note: z.optional(z.string()),
	sentiment: z.optional(z.string()),
})

export type CookLog = z.output<typeof cookLogSchema>

export const cookLogsSchema = z.looseObject({
	events: z.pipe(
		z.array(z.unknown()),
		z.transform((events) =>
			events.flatMap((event) => {
				const parsed = cookLogSchema.safeParse(event)
				return parsed.success ? [parsed.data] : []
			}),
		),
	),
	hasMore: z.optional(z.boolean()),
})
