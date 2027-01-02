// Chat action inputs (Zod, strict). Kept apart from the metadata so a handler can import its input
// type without importing the definitions that lazy-load it.
import { z } from "zod/mini"

/** The backend's limit for one chat message (MAX_CHAT_MESSAGE in src/backend/chat-stream.ts). */
export const MESSAGE_LIMIT = 2000

const position = z.int().check(z.nonnegative(), z.maximum(999))

export const askBunaInput = z.strictObject({
	message: z
		.string()
		.check(
			z.trim(),
			z.minLength(1),
			z.maxLength(MESSAGE_LIMIT),
			z.describe("What to say to Buna, in the person's words. At most 2,000 characters."),
		),
	photo: z
		.optional(z.string().check(z.minLength(1), z.maxLength(100)))
		.check(
			z.describe(
				"The id of the photo the person staged in Chat, sent with these words. Omit to send words only.",
			),
		),
	about: z
		.optional(
			z.strictObject({
				recipeId: z.string().check(z.minLength(1), z.maxLength(64)),
				step: z.optional(position),
				ingredient: z.optional(position),
				servings: z.optional(z.number().check(z.positive(), z.maximum(1000))),
				units: z.optional(z.enum(["metric", "us"])),
			}),
		)
		.check(
			z.describe(
				"The recipe open in Cook, and the step or ingredient (counted from 0) the question is about. Omit when it is not about what is being cooked.",
			),
		),
})

export const noInput = z.strictObject({})

export const acceptRecommendationInput = z.strictObject({
	recommendationId: z
		.string()
		.check(z.minLength(1), z.describe("The recommendation card's id, from its accept action.")),
	date: z
		.optional(z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)))
		.check(z.describe("A local day (YYYY-MM-DD) to plan it on instead of the day Buna suggested.")),
	mealType: z
		.optional(z.enum(["breakfast", "lunch", "dinner", "snack"]))
		.check(z.describe("The meal to plan it for instead of the one Buna suggested.")),
})
