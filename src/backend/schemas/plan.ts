// Edge parse for the Plan's reads (backend returns `v.any()` slots). Loose and element-tolerant,
// like native PlanDTO.swift: one odd slot is dropped, never the whole Plan; an unreadable
// alternative or dish becomes null so every survivor keeps the position the backend addresses it
// by. The output is structurally the Plan domain's WireSlot.
import { z } from "zod/mini"

const text = z.catch(z.optional(z.string()), undefined)
const num = z.catch(z.optional(z.number()), undefined)
const times = z.catch(z.optional(z.looseObject({ total: num })), undefined)

/**
 * Plan rows and cards draw a recipe small, so they take the backend's small picture (a copy of the
 * photo, or drawn from the ingredients when there is none) and fall back to the photo. Projections
 * send `thumbUrl` only while it was made from the current photo; a whole recipe doc
 * sends `thumbSourceUrl` too, checked here the same way.
 */
const smallPhoto = <T extends { imageUrl?: string; thumbUrl?: string; thumbSourceUrl?: string }>(
	row: T,
) => {
	const stale = row.thumbSourceUrl !== undefined && row.thumbSourceUrl !== row.imageUrl
	const small = stale ? undefined : row.thumbUrl
	return { ...row, imageUrl: small || row.imageUrl, drawn: !row.imageUrl && Boolean(small) }
}

const recipe = z.catch(
	z.optional(
		z.pipe(
			z.looseObject({
				_id: text,
				slug: text,
				title: text,
				imageUrl: text,
				thumbUrl: text,
				/** The dish cut out of its photo, large and small: a recipe from Buna's catalog. */
				cutoutUrl: text,
				cutoutThumbUrl: text,
				times,
				timesMade: num,
			}),
			z.transform(smallPhoto),
		),
	),
	undefined,
)

const alternative = z.looseObject({
	recipeId: z.string(),
	title: text,
	imageUrl: text,
	times,
	reason: text,
	rank: num,
})

/** What a dish clashes with. Exactly these fields: "It's fine" sends back what was shown. */
const clashes = z.catch(
	z.optional(
		z.array(
			z.object({ person: z.optional(z.string()), allergy: z.string(), ingredient: z.string() }),
		),
	),
	undefined,
)

const dish = z.looseObject({
	dishId: z.string(),
	recipeId: text,
	title: text,
	status: text,
	recipe,
	allergyClashes: clashes,
})

/** The dish as the slot stores it: what was said of it stands here. */
const storedDish = z.looseObject({
	dishId: text,
	feedback: z.catch(z.optional(z.looseObject({ sentiment: text })), undefined),
})

/** Keeps positions: an element that fails to parse becomes null. */
const positional = <T extends z.ZodMiniType>(element: T) =>
	z.pipe(
		z.catch(z.optional(z.array(z.unknown())), undefined),
		z.transform((items) =>
			items?.map((item) => {
				const parsed = element.safeParse(item)
				return parsed.success ? (parsed.data as z.output<T>) : null
			}),
		),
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
	/** A meal of one dish; of several, each dish has its own. */
	allergyClashes: clashes,
	alternativesResolved: positional(alternative),
	selectedAlternativeIndex: num,
	dishesResolved: positional(dish),
	dishes: z.catch(z.optional(z.array(storedDish)), undefined),
})

/** Drops slots that do not parse (no `_id`), keeps the rest. */
const slots = z.pipe(
	z.array(z.unknown()),
	z.transform((items) =>
		items.flatMap((item) => {
			const parsed = slotSchema.safeParse(item)
			return parsed.success ? [parsed.data] : []
		}),
	),
)

export const upcomingCalendarSchema = z.looseObject({ slots })
export type UpcomingCalendar = z.output<typeof upcomingCalendarSchema>

export const calendarHistorySchema = z.looseObject({
	days: z.array(z.looseObject({ date: z.string(), slots })),
})
export type CalendarHistory = z.output<typeof calendarHistorySchema>

/** A recipe the add-meal sheet can pick (`recipes:cards`, `recipes:search` with `lean`). */
export const pickableRecipeSchema = z.pipe(
	z.looseObject({
		_id: z.string(),
		title: z.string(),
		slug: text,
		imageUrl: text,
		thumbUrl: text,
		thumbSourceUrl: text,
		cutoutUrl: text,
		cuisine: text,
		skillLevel: z.catch(z.optional(z.looseObject({ level: text })), undefined),
		times,
		timesMade: num,
		lastMadeAt: num,
		tags: z.catch(z.optional(z.array(z.string())), undefined),
		_creationTime: num,
		deletedAt: num,
	}),
	z.transform((row) => ({ ...smallPhoto(row), photoUrl: row.imageUrl })),
)
export type PickableRecipe = z.output<typeof pickableRecipeSchema>

const pickables = z.pipe(
	z.array(z.unknown()),
	z.transform((items) =>
		items.flatMap((item) => {
			const parsed = pickableRecipeSchema.safeParse(item)
			return parsed.success && parsed.data.deletedAt === undefined ? [parsed.data] : []
		}),
	),
)

export const recipePageSchema = z.looseObject({
	recipes: pickables,
	hasMore: z.catch(z.boolean(), false),
	cursor: z.catch(z.nullable(z.string()), null),
})

export const recipeSearchSchema = pickables
