// Plan action inputs (Zod, strict), mirroring the backend MCP tools of the same names. Kept apart
// from actions.ts so a handler can import its input type without the metadata that lazy-loads it.
import { z } from "zod/mini"

const day = z
	.string()
	.check(
		z.regex(/^\d{4}-\d{2}-\d{2}$/),
		z.describe("The day, as YYYY-MM-DD in the household's local calendar."),
	)
const mealType = z
	.enum(["breakfast", "lunch", "dinner", "snack"])
	.check(z.describe("Breakfast, lunch, dinner or snack."))

/** How many meals are decided in one go. */
export const MOST_SLOTS = 28

export const setSlotStatusInput = z.strictObject({
	slotIds: z
		.array(z.string())
		.check(
			z.minLength(1),
			z.maxLength(MOST_SLOTS),
			z.describe("The meals to decide. One id to decide one meal."),
		),
	action: z.enum(["accept", "skip", "cook", "uncook"]).check(z.describe("What to do with them.")),
	dishId: z
		.optional(z.string())
		.check(z.describe("Decide one dish of a single meal; omit for the whole meal.")),
	expectedVersion: z.optional(z.number()).check(z.describe("The meal version you read.")),
})

export const acceptAllergyClashInput = z.strictObject({
	slotId: z.string().check(z.minLength(1), z.describe("The meal.")),
	dishId: z
		.optional(z.string())
		.check(z.describe("Which dish. Required when the meal has several.")),
	clashes: z
		.array(
			z.strictObject({
				person: z.optional(z.string()),
				allergy: z.string(),
				ingredient: z.string(),
			}),
		)
		.check(z.minLength(1), z.describe("The clashes the person was shown, unchanged.")),
	expectedVersion: z.number().check(z.describe("The meal version you read.")),
})

export const saveCookFeedbackInput = z.strictObject({
	slotId: z.string().check(z.minLength(1), z.describe("The cooked meal.")),
	sentiment: z
		.enum(["up", "down", "none"])
		.check(z.describe("Thumbs up, thumbs down, or no rating.")),
	note: z
		.optional(z.string().check(z.maxLength(500)))
		.check(z.describe("A short note for next time.")),
	dishId: z
		.optional(z.string())
		.check(z.describe("Which dish. Required when the meal has several.")),
})

export const swapSlotAlternativeInput = z.strictObject({
	slotId: z.string().check(z.minLength(1), z.describe("The meal to swap.")),
	alternativeIndex: z
		.optional(z.number().check(z.gte(0)))
		.check(z.describe("Which of the meal's alternatives, by its position. Omit for the next one.")),
	dishId: z
		.optional(z.string())
		.check(z.describe("Which dish. Required when the meal has several.")),
	expectedVersion: z.optional(z.number()).check(z.describe("The meal version you read.")),
})

export const replaceSlotInput = z.strictObject({
	slot: z
		.strictObject({
			date: day,
			mealType,
			recipeId: z.optional(z.string()).check(z.describe("A recipe from the Library.")),
			title: z
				.optional(z.string().check(z.trim(), z.minLength(1), z.maxLength(120)))
				.check(z.describe("A quick meal's name.")),
		})
		.check(
			z.refine((s) => (s.recipeId === undefined) !== (s.title === undefined), {
				message: "Give a recipeId or a title, not both.",
			}),
			z.describe("Where the meal goes and what it is: a recipeId or a title."),
		),
	expectAbsent: z
		.optional(z.boolean())
		.check(
			z.describe("Refuse if that day and meal already hold food. Skipped food doesn't count."),
		),
})

export const removeSlotInput = z.strictObject({
	slotId: z.string().check(z.minLength(1), z.describe("The meal to remove from the plan.")),
	dishId: z
		.optional(z.string())
		.check(z.describe("Remove only this dish of a meal of several; the rest of the meal stays.")),
	date: z.optional(day),
})

export const openAddMealInput = z.strictObject({
	date: z.optional(day),
	mealType: z.optional(mealType),
	recipeId: z
		.optional(z.string().check(z.minLength(1)))
		.check(
			z.describe(
				"Open with this recipe already chosen, so the person picks only the day and meal.",
			),
		),
})

const move = z.strictObject({
	fromDate: day.check(z.describe("The meal's day now, as YYYY-MM-DD.")),
	fromMealType: mealType.check(z.describe("The meal's meal type now.")),
	toDate: day.check(z.describe("The day it goes to, as YYYY-MM-DD.")),
	toMealType: mealType.check(z.describe("The meal type it goes to.")),
})

export const moveCalendarSlotsInput = z.strictObject({
	moves: z
		.array(move)
		.check(
			z.minLength(1),
			z.maxLength(1),
			z.describe(
				"The one meal to move: where it is and where it goes. A meal already there swaps places with it.",
			),
		),
})
