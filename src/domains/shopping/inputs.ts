// Shopping action inputs (Zod, strict). Kept apart from actions.ts so a handler can import its input
// type without importing the metadata that lazy-loads it. MCP-named actions use the MCP tool's
// property names and a subset of its fields (src/app/catalog.test.ts holds them to it).
import { z } from "zod/mini"

const itemId = z.string().check(z.minLength(1), z.describe("The shopping item's id."))
const itemIds = z
	.array(z.string().check(z.minLength(1)))
	.check(
		z.minLength(1),
		z.maxLength(200),
		z.describe("The shopping item ids of one section, as the list shows them now."),
	)

export const toggleShoppingItemInput = z.strictObject({
	itemId,
	checked: z
		.boolean()
		.check(z.describe("true to check the item off, false to put it back on the list.")),
	expectedVersion: z
		.optional(z.number())
		.check(z.describe("The item version you read; a newer one refuses instead of overwriting.")),
})

export const haveShoppingItemInput = z.strictObject({
	itemId,
	name: z
		.string()
		.check(
			z.trim(),
			z.minLength(1),
			z.maxLength(120),
			z.describe("The item, as the list names it."),
		),
})

export const tickSharedItemInput = z.strictObject({
	shareToken: z.string().check(z.minLength(1), z.describe("The token in the list's link.")),
	itemId,
	checked: z
		.boolean()
		.check(z.describe("true to check the item off, false to put it back on the list.")),
})

export const addShoppingItemInput = z.strictObject({
	name: z
		.string()
		.check(
			z.trim(),
			z.minLength(1),
			z.maxLength(120),
			z.describe("What to buy, as a person would write it."),
		),
})

export const deleteShoppingItemInput = z.strictObject({
	itemId,
	listId: z
		.optional(z.string().check(z.minLength(1)))
		.check(z.describe("The list's id; the active list when omitted.")),
})

export const clearCheckedShoppingItemsInput = z.strictObject({})

export const clearCheckedItemsInput = z.strictObject({ itemIds })

export const checkShoppingItemsInput = z.strictObject({
	itemIds,
	checked: z
		.boolean()
		.check(z.describe("true to check every item off, false to put them all back.")),
})

export const removeShoppingItemsInput = z.strictObject({ itemIds })

export const setShoppingGroupingInput = z.strictObject({
	grouping: z
		.enum(["aisle", "recipe"])
		.check(
			z.describe("aisle walks the store; recipe groups items under the meals that need them."),
		),
})

export const pantryOutInput = z.strictObject({
	pantryItemId: z
		.string()
		.check(z.minLength(1), z.describe("The pantry item the household has run out of.")),
	name: z
		.optional(z.string().check(z.maxLength(120)))
		.check(z.describe("The staple's name, for the confirmation.")),
})

export const addPantryItemsInput = z.strictObject({
	items: z
		.array(
			z.strictObject({
				name: z
					.string()
					.check(z.trim(), z.minLength(1), z.maxLength(120), z.describe("The ingredient on hand.")),
				confidence: z
					.optional(z.enum(["staple", "usual"]))
					.check(z.describe("staple when the household always keeps it; usual otherwise.")),
			}),
		)
		.check(z.minLength(1), z.maxLength(100), z.describe("One entry per ingredient on hand.")),
})

export const updatePantryItemInput = z.strictObject({
	itemId: z.string().check(z.minLength(1), z.describe("The pantry item's id.")),
	patch: z
		.strictObject({
			confidence: z
				.enum(["staple", "usual"])
				.check(z.describe("staple when the household always keeps it; usual otherwise.")),
		})
		.check(z.describe("What changes: today only staple or usual.")),
	expectedVersion: z
		.optional(z.number())
		.check(z.describe("The item version you read; a newer one refuses instead of overwriting.")),
})

export const removePantryItemInput = z.strictObject({
	itemId: z.string().check(z.minLength(1), z.describe("The pantry item's id.")),
})

export const openShoppingSheetInput = z.strictObject({})
