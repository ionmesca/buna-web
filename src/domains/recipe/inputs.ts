// Recipe action inputs (Zod, strict). `add_cook_log` is the MCP tool's name and a subset of its input.
import { z } from "zod"

export const addCookLogInput = z
	.object({
		recipeId: z.string().min(1).describe("The recipe the household cooked, off the plan."),
		occurredAt: z
			.number()
			.optional()
			.describe("When it was cooked, in milliseconds since 1970. Defaults to now."),
		note: z.string().max(500).optional().describe("A short note for next time."),
		servings: z.number().min(1).max(20).optional().describe("How many servings were made."),
	})
	.strict()

export const addMissingToListInput = z
	.object({
		recipeId: z
			.string()
			.min(1)
			.optional()
			.describe(
				"The recipe whose missing ingredients go on the list. Defaults to the one on screen.",
			),
		servings: z
			.number()
			.int()
			.min(1)
			.max(20)
			.optional()
			.describe("Servings to scale the amounts to. Defaults to the recipe's own servings."),
	})
	.strict()

export const openRecipeInput = z
	.object({
		recipeId: z.string().min(1).describe("The recipe's id (or its slug)."),
		slotId: z.string().optional().describe("The planned meal it was opened from, if any."),
		dishId: z.string().optional().describe("Which dish of that meal."),
	})
	.strict()

export const planRecipeInput = z
	.object({
		recipeId: z
			.string()
			.min(1)
			.optional()
			.describe("The recipe to put on the plan. Defaults to the one on screen."),
	})
	.strict()

export const dismissImportNoticeInput = z
	.object({
		recipeId: z.string().min(1).describe("The imported recipe whose notice the person closed."),
	})
	.strict()
