// Edge parse for the shopping list, whose backend return is `v.any()` (loose: unknown fields pass,
// missing optional ones default). Shapes follow native ShoppingDTO.swift. Tolerance is per field
// where a bad value should cost only that field: a malformed ledger breakdown costs the breakdown.
// The tab's count reads this before the first screen; the pantry is in pantry.ts, sharing in
// shared-list.ts.
import { z } from "zod/mini"

export const visualSchema = z.looseObject({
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

export const listSchema = z.looseObject({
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
