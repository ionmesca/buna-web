// Edge parse for Shopping and Pantry reads whose backend return is `v.any()` (loose: unknown
// fields pass, missing optional ones default). Shapes follow native ShoppingDTO.swift and
// PantryExclusionDTO.swift. Tolerance is per field where a bad value should cost only that field:
// a malformed ledger breakdown costs the breakdown, an odd exclusion row costs that row.
import { z } from "zod/mini"

const visualSchema = z.looseObject({
	displayName: z.optional(z.string()),
	imageUrl: z.optional(z.string()),
})

const sourceSchema = z.looseObject({
	itemId: z.optional(z.string()),
	amount: z.optional(z.number()),
	unit: z.optional(z.string()),
	origin: z.optional(
		z.looseObject({
			kind: z.optional(z.string()),
			recipeId: z.optional(z.string()),
			recipeTitle: z.optional(z.string()),
		}),
	),
})

export const shoppingItemSchema = z.pipe(
	z.looseObject({
		_id: z.string(),
		_creationTime: z.number(),
		name: z.string(),
		displayName: z.optional(z.string()),
		category: z.optional(z.string()),
		checked: z._default(z.boolean(), false),
		amount: z.optional(z.number()),
		unit: z.optional(z.string()),
		/** Each part of what to buy, when they have no common total (then there is no `amount`). */
		amounts: z.catch(
			z.optional(z.array(z.looseObject({ amount: z.number(), unit: z.optional(z.string()) }))),
			undefined,
		),
		updatedAt: z.optional(z.number()),
		imageUrl: z.catch(z.optional(z.string()), undefined),
		ingredientVisual: z.catch(z.optional(visualSchema), undefined),
		recipeSources: z.catch(
			z.optional(z.array(z.looseObject({ recipeTitle: z.optional(z.string()) }))),
			undefined,
		),
		/** The ledger's breakdown; absent on a household without the ledger. */
		sources: z.catch(z.optional(z.array(sourceSchema)), undefined),
	}),
	z.transform((item) => ({ ...item, version: item.updatedAt ?? item._creationTime })),
)

export type ShoppingItem = z.output<typeof shoppingItemSchema>

const listSchema = z.looseObject({
	_id: z.string(),
	syncStaleSince: z.optional(z.number()),
	layoutConfig: z.catch(z.optional(z.looseObject({ groupBy: z.optional(z.string()) })), undefined),
})

export const activeListSchema = z.nullable(
	z.object({
		list: listSchema,
		items: z.array(shoppingItemSchema),
	}),
)

export type ActiveList = z.output<typeof activeListSchema>

/** `shoppingLists:getActiveListShareCredential`: the bearer token behind the Share link. */
export const shareCredentialSchema = z.nullable(
	z.looseObject({ listId: z.string(), shareToken: z.string() }),
)

/** `shoppingLists:getByShareToken`: the public list. */
export const sharedListSchema = z.nullable(
	z.object({
		household: z.catch(
			z.nullable(
				z.looseObject({
					name: z.string(),
					measurementSystem: z.catch(z.optional(z.enum(["metric", "us"])), undefined),
				}),
			),
			null,
		),
		list: listSchema,
		items: z.array(shoppingItemSchema),
	}),
)

export type SharedList = z.output<typeof sharedListSchema>

export const pantryItemSchema = z.pipe(
	z.looseObject({
		_id: z.string(),
		_creationTime: z.number(),
		name: z.string(),
		displayName: z.optional(z.string()),
		category: z.optional(z.string()),
		/** "staple" or anything else, which reads as "usual" (native PantryConfidence). */
		confidence: z.pipe(
			z.optional(z.string()),
			z.transform((raw) => (raw === "staple" ? ("staple" as const) : ("usual" as const))),
		),
		imageUrl: z.catch(z.optional(z.string()), undefined),
		ingredientVisual: z.catch(z.optional(visualSchema), undefined),
		updatedAt: z.optional(z.number()),
	}),
	z.transform((item) => ({ ...item, version: item.updatedAt ?? item._creationTime })),
)

export type PantryItem = z.output<typeof pantryItemSchema>

export const pantryListSchema = z.looseObject({ items: z.array(pantryItemSchema) })

const exclusionRowSchema = z.looseObject({
	id: z.string(),
	name: z.string().check(z.minLength(1)),
	pantryItemId: z.string().check(z.minLength(1)),
	imageUrl: z.catch(z.optional(z.string()), undefined),
	category: z.catch(z.optional(z.string()), undefined),
})

/**
 * `mealShoppingSync:pantryExclusions`: staples left off the list. A row without a name or a
 * pantry id is dropped (a chip with no door behind it), never the whole notice.
 */
export const pantryExclusionsSchema = z.pipe(
	z.looseObject({ items: z.catch(z.array(z.unknown()), []) }),
	z.transform(({ items }) =>
		items.flatMap((row) => {
			const parsed = exclusionRowSchema.safeParse(row)
			return parsed.success ? [parsed.data] : []
		}),
	),
)

export type PantryExclusion = z.output<typeof pantryExclusionsSchema>[number]
