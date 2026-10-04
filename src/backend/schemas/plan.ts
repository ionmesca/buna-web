// Edge parse for the Plan's reads (backend returns `v.any()` slots). Loose and element-tolerant,
// like native PlanDTO.swift: one odd slot is dropped, never the whole Plan; an unreadable
// alternative or dish becomes null so every survivor keeps the position the backend addresses it
// by. The output is structurally the Plan domain's WireSlot.
import { z } from "zod"

const text = z.string().optional().catch(undefined)
const num = z.number().optional().catch(undefined)
const times = z.looseObject({ total: num }).optional().catch(undefined)

const recipe = z
	.looseObject({
		_id: text,
		slug: text,
		title: text,
		imageUrl: text,
		times,
	})
	.optional()
	.catch(undefined)

const alternative = z.looseObject({
	recipeId: z.string(),
	title: text,
	imageUrl: text,
	times,
	reason: text,
	rank: num,
})

const dish = z.looseObject({
	dishId: z.string(),
	recipeId: text,
	title: text,
	status: text,
	recipe,
})

/** Keeps positions: an element that fails to parse becomes null. */
const positional = <T extends z.ZodType>(element: T) =>
	z
		.array(z.unknown())
		.optional()
		.catch(undefined)
		.transform((items) =>
			items?.map((item) => {
				const parsed = element.safeParse(item)
				return parsed.success ? (parsed.data as z.output<T>) : null
			}),
		)

export const slotSchema = z.looseObject({
	_id: z.string(),
	_creationTime: num,
	updatedAt: num,
	date: text,
	mealType: text,
	status: text,
	role: text,
	title: text,
	contextReason: text,
	recipe,
	alternativesResolved: positional(alternative),
	selectedAlternativeIndex: num,
	dishesResolved: positional(dish),
	dishes: z
		.array(z.looseObject({ dishId: text }))
		.optional()
		.catch(undefined),
})

/** Drops slots that do not parse (no `_id`), keeps the rest. */
const slots = z.array(z.unknown()).transform((items) =>
	items.flatMap((item) => {
		const parsed = slotSchema.safeParse(item)
		return parsed.success ? [parsed.data] : []
	}),
)

export const upcomingCalendarSchema = z.looseObject({ slots })
export type UpcomingCalendar = z.output<typeof upcomingCalendarSchema>

export const calendarHistorySchema = z.looseObject({
	days: z.array(z.looseObject({ date: z.string(), slots })),
})
export type CalendarHistory = z.output<typeof calendarHistorySchema>

/** A recipe the add-meal sheet can pick (`recipes:list` lean rows, `recipes:search` docs). */
export const pickableRecipeSchema = z.looseObject({
	_id: z.string(),
	title: z.string(),
	slug: text,
	imageUrl: text,
	cuisine: text,
	skillLevel: z.looseObject({ level: text }).optional().catch(undefined),
	times,
	lastMadeAt: num,
	deletedAt: num,
})
export type PickableRecipe = z.output<typeof pickableRecipeSchema>

const pickables = z.array(z.unknown()).transform((items) =>
	items.flatMap((item) => {
		const parsed = pickableRecipeSchema.safeParse(item)
		return parsed.success && parsed.data.deletedAt === undefined ? [parsed.data] : []
	}),
)

export const recipePageSchema = z.looseObject({
	recipes: pickables,
	hasMore: z.boolean().catch(false),
	cursor: z.string().nullable().catch(null),
})

export const recipeSearchSchema = pickables
