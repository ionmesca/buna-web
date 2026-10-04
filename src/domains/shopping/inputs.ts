// Shopping action inputs (Zod, strict). Kept apart from actions.ts so a handler can import its input
// type without importing the metadata that lazy-loads it. MCP-named actions use the MCP tool's
// property names and a subset of its fields (src/app/catalog.test.ts holds them to it).
import { z } from "zod"

const itemId = z.string().min(1).describe("The shopping item's id.")
const itemIds = z
	.array(z.string().min(1))
	.min(1)
	.max(200)
	.describe("The shopping item ids of one section, as the list shows them now.")

export const toggleShoppingItemInput = z
	.object({
		itemId,
		checked: z.boolean().describe("true to check the item off, false to put it back on the list."),
		expectedVersion: z
			.number()
			.optional()
			.describe("The item version you read; a newer one refuses instead of overwriting."),
	})
	.strict()

export const addShoppingItemInput = z
	.object({
		name: z.string().trim().min(1).max(120).describe("What to buy, as a person would write it."),
	})
	.strict()

export const deleteShoppingItemInput = z
	.object({
		itemId,
		listId: z.string().min(1).optional().describe("The list's id; the active list when omitted."),
	})
	.strict()

export const clearCheckedShoppingItemsInput = z.object({}).strict()

export const clearCheckedItemsInput = z.object({ itemIds }).strict()

export const checkShoppingItemsInput = z
	.object({
		itemIds,
		checked: z.boolean().describe("true to check every item off, false to put them all back."),
	})
	.strict()

export const removeShoppingItemsInput = z.object({ itemIds }).strict()

export const setShoppingGroupingInput = z
	.object({
		grouping: z
			.enum(["aisle", "recipe"])
			.describe("aisle walks the store; recipe groups items under the meals that need them."),
	})
	.strict()

export const pantryOutInput = z
	.object({
		pantryItemId: z.string().min(1).describe("The pantry item the household has run out of."),
		name: z.string().max(120).optional().describe("The staple's name, for the confirmation."),
	})
	.strict()

export const addPantryItemsInput = z
	.object({
		items: z
			.array(
				z
					.object({
						name: z.string().trim().min(1).max(120).describe("The ingredient on hand."),
						confidence: z
							.enum(["staple", "usual"])
							.optional()
							.describe("staple when the household always keeps it; usual otherwise."),
					})
					.strict(),
			)
			.min(1)
			.max(100)
			.describe("One entry per ingredient on hand."),
	})
	.strict()

export const updatePantryItemInput = z
	.object({
		itemId: z.string().min(1).describe("The pantry item's id."),
		patch: z
			.object({
				confidence: z
					.enum(["staple", "usual"])
					.describe("staple when the household always keeps it; usual otherwise."),
			})
			.strict()
			.describe("What changes: today only staple or usual."),
		expectedVersion: z
			.number()
			.optional()
			.describe("The item version you read; a newer one refuses instead of overwriting."),
	})
	.strict()

export const removePantryItemInput = z
	.object({ itemId: z.string().min(1).describe("The pantry item's id.") })
	.strict()

export const openShoppingSheetInput = z.object({}).strict()
