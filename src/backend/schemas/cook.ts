// Edge parse for what Cook and Done read (backend returns are `v.any()`; loose: unknown fields pass,
// missing optional ones default). Shapes follow native RecipeDetailDTO.swift and PlanDTO.swift.
// Cook keeps its own narrow recipe shape rather than the Read page's, so neither room loads the
// other's code; the Recipe package may lift a shared one later (docs/decisions/2026-10-04-s7-*).
import { z } from "zod"

const num = z.number().finite()
const readiness = z
	.string()
	.optional()
	.transform((value) =>
		value === "extracted" || value === "needs_review" || value === "cook_ready" ? value : undefined,
	)

const timerSchema = z.looseObject({
	id: z.string(),
	label: z.string(),
	durationMinutes: num,
})

const stepSchema = z.looseObject({
	text: z.string().default(""),
	timerMinutes: num.optional(),
	timers: z
		.array(z.unknown())
		.optional()
		.transform((list) =>
			(list ?? []).flatMap((t) => {
				const parsed = timerSchema.safeParse(t)
				return parsed.success ? [parsed.data] : []
			}),
		),
	ingredientIndices: z.array(num).optional(),
	equipment: z.array(z.string()).optional(),
	tip: z.string().optional(),
	imageUrl: z.string().optional(),
})

const ingredientSchema = z.looseObject({
	raw: z.string().optional(),
	name: z.string().optional(),
	displayName: z.string().optional(),
	amount: num.optional(),
	unit: z.string().optional(),
	notes: z.string().optional(),
	category: z.string().optional(),
	imageUrl: z.string().optional(),
	amountEstimated: z.boolean().optional().catch(undefined),
})

const implicitUseSchema = z.looseObject({
	id: z.string().optional(),
	name: z.string(),
	stepIndex: num,
})

const ingredientUseSchema = z.looseObject({
	id: z.string(),
	ingredientIndex: num,
	stepIndex: num,
	amount: num.optional(),
	unit: z.string().optional(),
	form: z.string().optional(),
	role: z.string().optional(),
})

const componentSchema = z.looseObject({ id: z.string(), name: z.string() })
const componentUseSchema = z.looseObject({ componentId: z.string(), stepIndex: num })

/** Keeps the entries that parse; one malformed use never hides the rest. */
const each = <T extends z.ZodType>(schema: T) =>
	z
		.array(z.unknown())
		.optional()
		.transform((list) =>
			(list ?? []).flatMap((item) => {
				const parsed = schema.safeParse(item)
				return parsed.success ? [parsed.data as z.output<T>] : []
			}),
		)

const preparationSchema = z.looseObject({
	ingredientUses: each(ingredientUseSchema),
	components: each(componentSchema),
	componentUses: each(componentUseSchema),
	implicitUses: each(implicitUseSchema),
})

export const cookRecipeSchema = z
	.looseObject({
		_id: z.string(),
		title: z.string().default("Recipe"),
		imageUrl: z.string().optional(),
		servings: num.optional(),
		importReadiness: readiness,
		timesMade: num.optional(),
		steps: z.array(stepSchema).default([]),
		ingredients: z.array(ingredientSchema).default([]),
		preparation: preparationSchema.optional().catch(undefined),
		preparationStatus: z
			.looseObject({
				available: z.boolean().optional(),
				valid: z.boolean().optional(),
				stale: z.boolean().optional(),
			})
			.optional()
			.catch(undefined),
	})
	.transform(({ preparation, preparationStatus: status, ...recipe }) => ({
		...recipe,
		// Native usesFreshPreparation: the graph counts only while it is available, valid and not
		// stale against the recipe's text; otherwise a step falls back to its ingredientIndices.
		preparation:
			preparation && status?.available === true && status.valid === true && status.stale === false
				? preparation
				: undefined,
	}))

export type CookRecipe = z.output<typeof cookRecipeSchema>
export type CookStep = CookRecipe["steps"][number]
export type CookIngredient = CookRecipe["ingredients"][number]

/** `recipes:getById` answers null for a missing or foreign recipe. */
export const cookRecipeAnswer = cookRecipeSchema.nullable()

const dishSchema = z.looseObject({
	dishId: z.string().optional(),
	recipeId: z.string().optional(),
	title: z.string().optional(),
	status: z.string().optional(),
})

export const calendarSlotSchema = z.looseObject({
	_id: z.string(),
	_creationTime: z.number().optional(),
	updatedAt: z.number().optional(),
	date: z.string().optional(),
	mealType: z.string().optional(),
	status: z.string(),
	recipeId: z.string().optional(),
	title: z.string().optional(),
	dishes: z.array(dishSchema).optional(),
	dishesResolved: z.array(dishSchema).optional(),
	recipe: z.looseObject({ title: z.string().optional() }).optional(),
})

export type CalendarSlot = z.output<typeof calendarSlotSchema>

export const upcomingCalendarSchema = z.looseObject({
	slots: z.array(z.unknown()).transform((slots) =>
		slots.flatMap((slot) => {
			const parsed = calendarSlotSchema.safeParse(slot)
			return parsed.success ? [parsed.data] : []
		}),
	),
})

const cookLogSchema = z.looseObject({
	_id: z.string(),
	eventType: z.string(),
	occurredAt: num,
	note: z.string().optional(),
	sentiment: z.string().optional(),
})

export type CookLog = z.output<typeof cookLogSchema>

export const cookLogsSchema = z.looseObject({
	events: z.array(z.unknown()).transform((events) =>
		events.flatMap((event) => {
			const parsed = cookLogSchema.safeParse(event)
			return parsed.success ? [parsed.data] : []
		}),
	),
	hasMore: z.boolean().optional(),
})
