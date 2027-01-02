// Edge parse for the pantry reads (loose, as in shopping.ts). Shapes follow native ShoppingDTO.swift
// and PantryExclusionDTO.swift: an odd exclusion row costs that row. Apart from shopping.ts, so that
// the first load goes without them.
import { z } from "zod/mini"
import { visualSchema } from "./shopping"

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
