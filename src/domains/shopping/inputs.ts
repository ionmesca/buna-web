// Shopping action inputs (Zod, strict). Kept apart from actions.ts so a handler can import its input
// type without importing the metadata that lazy-loads it.
import { z } from "zod"

export const toggleShoppingItemInput = z
	.object({
		itemId: z.string().min(1).describe("The shopping item's id."),
		checked: z.boolean().describe("true to check the item off, false to put it back on the list."),
		expectedVersion: z
			.number()
			.optional()
			.describe("The item version you read; a newer one refuses instead of overwriting."),
	})
	.strict()
