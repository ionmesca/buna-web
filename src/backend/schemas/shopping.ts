// Edge parse for Shopping reads whose backend return is `v.any()` (loose: unknown fields pass,
// missing optional ones default). Shapes follow native's ShoppingDTO.swift; the Shopping package
// owns and grows this file's consumers.
import { z } from "zod"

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
	})
	.transform((item) => ({ ...item, version: item.updatedAt ?? item._creationTime }))

export type ShoppingItem = z.output<typeof shoppingItemSchema>

export const activeListSchema = z
	.object({
		list: z.looseObject({ _id: z.string(), syncStaleSince: z.number().optional() }),
		items: z.array(shoppingItemSchema),
	})
	.nullable()

export type ActiveList = z.output<typeof activeListSchema>
