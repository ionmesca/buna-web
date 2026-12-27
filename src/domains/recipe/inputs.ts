// Recipe action inputs (Zod, strict). `add_cook_log` is the MCP tool's name and a subset of its input.
import { z } from "zod/mini"

export const addCookLogInput = z.strictObject({
	recipeId: z
		.string()
		.check(z.minLength(1), z.describe("The recipe the household cooked, off the plan.")),
	occurredAt: z
		.optional(z.number())
		.check(z.describe("When it was cooked, in milliseconds since 1970. Defaults to now.")),
	note: z
		.optional(z.string().check(z.maxLength(500)))
		.check(z.describe("A short note for next time.")),
	servings: z
		.optional(z.number().check(z.gte(1), z.lte(20)))
		.check(z.describe("How many servings were made.")),
})

export const addMissingToListInput = z.strictObject({
	recipeId: z
		.optional(z.string().check(z.minLength(1)))
		.check(
			z.describe(
				"The recipe whose missing ingredients go on the list. Defaults to the one on screen.",
			),
		),
	servings: z
		.optional(z.number().check(z.int(), z.gte(1), z.lte(20)))
		.check(z.describe("Servings to scale the amounts to. Defaults to the recipe's own servings.")),
})

export const openRecipeInput = z.strictObject({
	recipeId: z.string().check(z.minLength(1), z.describe("The recipe's id (or its slug).")),
	slotId: z.optional(z.string()).check(z.describe("The planned meal it was opened from, if any.")),
	dishId: z.optional(z.string()).check(z.describe("Which dish of that meal.")),
})

/** `plan_recipe` and `edit_recipe`: the recipe they act on, the one on screen by default. */
export const planRecipeInput = z.strictObject({
	recipeId: z
		.optional(z.string().check(z.minLength(1)))
		.check(z.describe("The recipe. Defaults to the one on screen.")),
})

export const dismissImportNoticeInput = z.strictObject({
	recipeId: z
		.string()
		.check(z.minLength(1), z.describe("The imported recipe whose notice the person closed.")),
})

export const editRecipeInput = planRecipeInput

/** `write_recipe` opens a blank editor: there is nothing to say. */
export const writeRecipeInput = z.strictObject({})

const ingredientRows = z.array(z.looseObject({ raw: z.string() }))
const stepRows = z.array(z.looseObject({ text: z.string().check(z.minLength(1)) }))

/** What a new recipe starts with; the rows are the editor's (draft.ts). */
export const createRecipeInput = z.strictObject({
	title: z.string().check(z.minLength(1), z.describe("Title.")),
	servings: z.optional(z.number().check(z.gte(1), z.lte(100))).check(z.describe("Serves.")),
	ingredients: ingredientRows.check(z.describe("All rows.")),
	steps: stepRows.check(z.describe("All rows.")),
	tips: z.optional(z.array(z.string())).check(z.describe("All rows.")),
})

// `update_recipe`'s fields the editor changes. A sent array replaces the stored one whole, so each
// row is the stored one with only the person's edit applied (draft.ts builds them).
export const updateRecipeInput = z.strictObject({
	id: z.string().check(z.minLength(1), z.describe("The recipe.")),
	title: z.optional(z.string().check(z.minLength(1))).check(z.describe("Title.")),
	servings: z.optional(z.number().check(z.gte(1), z.lte(100))).check(z.describe("Serves.")),
	ingredients: z.optional(ingredientRows).check(z.describe("All rows.")),
	steps: z.optional(stepRows).check(z.describe("All rows.")),
	tips: z.optional(z.array(z.string())).check(z.describe("All rows.")),
})
