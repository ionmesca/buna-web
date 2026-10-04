// Edge parse for Shopping and Pantry reads whose backend return is `v.any()` (loose: unknown
// fields pass, missing optional ones default). Shapes follow native ShoppingDTO.swift and
// PantryExclusionDTO.swift. Tolerance is per field where a bad value should cost only that field:
// a malformed ledger breakdown costs the breakdown, an odd exclusion row costs that row.
import { z } from "zod"

const visualSchema = z.looseObject({
	displayName: z.string().optional(),
	imageUrl: z.string().optional(),
})

const sourceSchema = z.looseObject({
	itemId: z.string().optional(),
	amount: z.number().optional(),
	unit: z.string().optional(),
	origin: z
		.looseObject({
			kind: z.string().optional(),
			recipeId: z.string().optional(),
			recipeTitle: z.string().optional(),
		})
		.optional(),
})

export const shoppingItemSchema = z
	.looseObject({
		_id: z.string(),
		_creationTime: z.number(),
		name: z.string(),
		displayName: z.string().optional(),
		category: z.string().optional(),
		checked: z.boolean().default(false),
		amount: z.number().optional(),
		unit: z.string().optional(),
		updatedAt: z.number().optional(),
		imageUrl: z.string().optional().catch(undefined),
		ingredientVisual: visualSchema.optional().catch(undefined),
		recipeSources: z
			.array(z.looseObject({ recipeTitle: z.string().optional() }))
			.optional()
			.catch(undefined),
		/** The ledger's breakdown; absent on a household without the ledger. */
		sources: z.array(sourceSchema).optional().catch(undefined),
	})
	.transform((item) => ({ ...item, version: item.updatedAt ?? item._creationTime }))

export type ShoppingItem = z.output<typeof shoppingItemSchema>

const listSchema = z.looseObject({
	_id: z.string(),
	syncStaleSince: z.number().optional(),
	layoutConfig: z.looseObject({ groupBy: z.string().optional() }).optional().catch(undefined),
})

export const activeListSchema = z
	.object({
		list: listSchema,
		items: z.array(shoppingItemSchema),
	})
	.nullable()

export type ActiveList = z.output<typeof activeListSchema>

/** `shoppingLists:getActiveListShareCredential`: the bearer token behind the Share link. */
export const shareCredentialSchema = z
	.looseObject({ listId: z.string(), shareToken: z.string() })
	.nullable()

/** `shoppingLists:getByShareToken`: the public, read-only list. */
export const sharedListSchema = z
	.object({
		household: z
			.looseObject({
				name: z.string(),
				measurementSystem: z.enum(["metric", "us"]).optional().catch(undefined),
			})
			.nullable()
			.catch(null),
		list: listSchema,
		items: z.array(shoppingItemSchema),
	})
	.nullable()

export type SharedList = z.output<typeof sharedListSchema>

export const pantryItemSchema = z
	.looseObject({
		_id: z.string(),
		_creationTime: z.number(),
		name: z.string(),
		displayName: z.string().optional(),
		category: z.string().optional(),
		/** "staple" or anything else, which reads as "usual" (native PantryConfidence). */
		confidence: z
			.string()
			.optional()
			.transform((raw) => (raw === "staple" ? ("staple" as const) : ("usual" as const))),
		imageUrl: z.string().optional().catch(undefined),
		ingredientVisual: visualSchema.optional().catch(undefined),
		updatedAt: z.number().optional(),
	})
	.transform((item) => ({ ...item, version: item.updatedAt ?? item._creationTime }))

export type PantryItem = z.output<typeof pantryItemSchema>

export const pantryListSchema = z.looseObject({ items: z.array(pantryItemSchema) })

const exclusionRowSchema = z.looseObject({
	id: z.string(),
	name: z.string().min(1),
	pantryItemId: z.string().min(1),
})

/**
 * `mealShoppingSync:pantryExclusions`: staples left off the list. A row without a name or a
 * pantry id is dropped (a chip with no door behind it), never the whole notice.
 */
export const pantryExclusionsSchema = z
	.looseObject({ items: z.array(z.unknown()).catch([]) })
	.transform(({ items }) =>
		items.flatMap((row) => {
			const parsed = exclusionRowSchema.safeParse(row)
			return parsed.success ? [parsed.data] : []
		}),
	)

export type PantryExclusion = z.output<typeof pantryExclusionsSchema>[number]
