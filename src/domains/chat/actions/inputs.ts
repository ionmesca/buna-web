// Chat action inputs (Zod, strict). Kept apart from the metadata so a handler can import its input
// type without importing the definitions that lazy-load it.
import { z } from "zod"

/** The backend's limit for one chat message (MAX_CHAT_MESSAGE in src/backend/chat-stream.ts). */
export const MESSAGE_LIMIT = 2000

export const askBunaInput = z
	.object({
		message: z
			.string()
			.trim()
			.min(1)
			.max(MESSAGE_LIMIT)
			.describe("What to say to Buna, in the person's words. At most 2,000 characters."),
		photo: z
			.string()
			.min(1)
			.max(100)
			.optional()
			.describe(
				"The id of the photo the person staged in Chat, sent with these words. Omit to send words only.",
			),
	})
	.strict()

export const noInput = z.object({}).strict()

export const acceptRecommendationInput = z
	.object({
		recommendationId: z
			.string()
			.min(1)
			.describe("The recommendation card's id, from its accept action."),
		date: z
			.string()
			.regex(/^\d{4}-\d{2}-\d{2}$/)
			.optional()
			.describe("A local day (YYYY-MM-DD) to plan it on instead of the day Buna suggested."),
		mealType: z
			.enum(["breakfast", "lunch", "dinner", "snack"])
			.optional()
			.describe("The meal to plan it for instead of the one Buna suggested."),
	})
	.strict()
