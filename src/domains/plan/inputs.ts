// Plan action inputs (Zod, strict), mirroring the backend MCP tools of the same names.
import { z } from "zod"

export const setSlotStatusInput = z
	.object({
		slotIds: z
			.array(z.string())
			.min(1)
			.max(28)
			.describe("The meals to decide. One id to decide one meal."),
		action: z.enum(["accept", "skip", "cook", "uncook"]).describe("What to do with them."),
		dishId: z
			.string()
			.optional()
			.describe("Decide one dish of a single meal; omit for the whole meal."),
		expectedVersion: z.number().optional().describe("The meal version you read."),
	})
	.strict()

export const saveCookFeedbackInput = z
	.object({
		slotId: z.string().min(1).describe("The cooked meal."),
		sentiment: z.enum(["up", "down", "none"]).describe("Thumbs up, thumbs down, or no rating."),
		note: z.string().max(500).optional().describe("A short note for next time."),
		dishId: z.string().optional().describe("Which dish. Required when the meal has several."),
	})
	.strict()
