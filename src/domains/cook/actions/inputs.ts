// Cook action inputs (Zod, strict). Kept apart from actions.ts so a handler can import its input
// type without importing the metadata that lazy-loads it.
import { z } from "zod"

export const finishCookingInput = z
	.object({
		recipeId: z.string().min(1).describe("The recipe that was cooked."),
		slotId: z
			.string()
			.min(1)
			.optional()
			.describe("The planned meal it was cooked for. Omit for a cook from the Library."),
		dishId: z
			.string()
			.min(1)
			.optional()
			.describe("Which dish of that meal. Needed when the meal has several."),
		sentiment: z
			.enum(["up", "down", "none"])
			.optional()
			.describe("Thumbs up, thumbs down, or no rating (the default)."),
		note: z.string().max(500).optional().describe("A short note for next time."),
	})
	.strict()

export const startCookInput = z
	.object({
		recipeId: z
			.string()
			.min(1)
			.optional()
			.describe("The recipe to cook. Omit for the recipe open on screen, with its meal."),
		slotId: z
			.string()
			.min(1)
			.optional()
			.describe("The planned meal being cooked. Omit to cook from the Library."),
		dishId: z.string().min(1).optional().describe("Which dish of that meal."),
		servings: z
			.number()
			.int()
			.min(1)
			.max(20)
			.optional()
			.describe("Servings to scale the amounts to. Omit for the recipe's own."),
	})
	.strict()
