// Plan action inputs (Zod, strict), mirroring the backend MCP tools of the same names. Kept apart
// from actions.ts so a handler can import its input type without the metadata that lazy-loads it.
import { z } from "zod"

const day = z
	.string()
	.regex(/^\d{4}-\d{2}-\d{2}$/)
	.describe("The day, as YYYY-MM-DD in the household's local calendar.")
const mealType = z
	.enum(["breakfast", "lunch", "dinner", "snack"])
	.describe("Breakfast, lunch, dinner or snack.")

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

export const swapSlotAlternativeInput = z
	.object({
		slotId: z.string().min(1).describe("The meal to swap."),
		alternativeIndex: z
			.number()
			.min(0)
			.optional()
			.describe("Which of the meal's alternatives, by its position. Omit for the first."),
		dishId: z.string().optional().describe("Which dish. Required when the meal has several."),
		expectedVersion: z.number().optional().describe("The meal version you read."),
	})
	.strict()

export const replaceSlotInput = z
	.object({
		slot: z
			.object({
				date: day,
				mealType,
				recipeId: z.string().optional().describe("A recipe from the Library."),
				title: z.string().trim().min(1).max(120).optional().describe("A quick meal's name."),
			})
			.strict()
			.refine((s) => (s.recipeId === undefined) !== (s.title === undefined), {
				message: "Give a recipeId or a title, not both.",
			})
			.describe("Where the meal goes and what it is: a recipeId or a title."),
		expectAbsent: z
			.boolean()
			.optional()
			.describe("Refuse if that day and meal already hold food, instead of adding a dish."),
	})
	.strict()

export const removeSlotInput = z
	.object({
		slotId: z.string().min(1).describe("The meal to remove from the plan."),
		dishId: z
			.string()
			.optional()
			.describe("Remove only this dish of a meal of several; the rest of the meal stays."),
		date: day.optional(),
	})
	.strict()

export const openAddMealInput = z
	.object({
		date: day.optional(),
		mealType: mealType.optional(),
		recipeId: z
			.string()
			.min(1)
			.optional()
			.describe("Open with this recipe already chosen, so the person picks only the day and meal."),
	})
	.strict()

const move = z
	.object({
		fromDate: day.describe("The meal's day now, as YYYY-MM-DD."),
		fromMealType: mealType.describe("The meal's meal type now."),
		toDate: day.describe("The day it goes to, as YYYY-MM-DD."),
		toMealType: mealType.describe("The meal type it goes to."),
	})
	.strict()

export const moveCalendarSlotsInput = z
	.object({
		moves: z
			.array(move)
			.min(1)
			.max(1)
			.describe(
				"The one meal to move: where it is and where it goes. A meal already there swaps places with it.",
			),
	})
	.strict()
