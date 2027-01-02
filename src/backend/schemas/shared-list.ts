// Edge parse for sharing the shopping list: the link's token and the public list behind it. Apart
// from shopping.ts, so that the first load goes without them.
import { z } from "zod/mini"
import { listSchema, shoppingItemSchema } from "./shopping"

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
