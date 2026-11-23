// Cook action inputs (Zod, strict). Kept apart from actions.ts so a handler can import its input
// type without importing the metadata that lazy-loads it.
import { z } from "zod/mini"

export const finishCookingInput = z.strictObject({
	recipeId: z.string().check(z.minLength(1), z.describe("The recipe that was cooked.")),
	slotId: z
		.optional(z.string().check(z.minLength(1)))
		.check(z.describe("The planned meal it was cooked for. Omit for a cook from the Library.")),
	dishId: z
		.optional(z.string().check(z.minLength(1)))
		.check(z.describe("Which dish of that meal. Needed when the meal has several.")),
	sentiment: z
		.optional(z.enum(["up", "down", "none"]))
		.check(z.describe("Thumbs up, thumbs down, or no rating (the default).")),
	note: z
		.optional(z.string().check(z.maxLength(500)))
		.check(z.describe("A short note for next time.")),
})

export const startCookInput = z.strictObject({
	recipeId: z
		.optional(z.string().check(z.minLength(1)))
		.check(z.describe("The recipe to cook. Omit for the recipe open on screen, with its meal.")),
	slotId: z
		.optional(z.string().check(z.minLength(1)))
		.check(z.describe("The planned meal being cooked. Omit to cook from the Library.")),
	dishId: z
		.optional(z.string().check(z.minLength(1)))
		.check(z.describe("Which dish of that meal.")),
	servings: z
		.optional(z.number().check(z.int(), z.gte(1), z.lte(20)))
		.check(z.describe("Servings to scale the amounts to. Omit for the recipe's own.")),
})
