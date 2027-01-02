/**
 * Plan: the rolling horizon of meals, its rows, menus and feedback.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S3. Words: CONTEXT.md.
 */
import {
	acceptAllergyClash,
	moveCalendarSlots,
	openAddMeal,
	removeSlot,
	replaceSlot,
	saveCookFeedback,
	setSlotStatus,
	swapSlotAlternative,
} from "./actions"

/** Plan's actions, for the catalogue (src/app/catalog.ts). */
export const planActions = [
	setSlotStatus,
	acceptAllergyClash,
	saveCookFeedback,
	swapSlotAlternative,
	replaceSlot,
	removeSlot,
	moveCalendarSlots,
	openAddMeal,
] as const

/** A cook's verdict on one dish, as Done and the feedback control hold it. */
export interface CookFeedback {
	sentiment: "up" | "down" | "none"
	note?: string
}

/** The meals as the Plan last showed them: Cook opens on these until it has read its own. */
export { useSeenMeals } from "./data"
/** The days around today a planned meal is read from: Cook reads the same ones. */
export { mealsAround, mealWindow } from "./meal-read"
export type { PlanMeal } from "./rows"
export { type PlanSearch, planSearchSchema } from "./search"
/** What a planned dish clashes with, over Cook's first step. */
export { MealAllergy } from "./ui/Allergy"
export { FeedbackControl } from "./ui/FeedbackControl"
/** A planned meal's recipe on its Read page (S6), as a page or the pane beside the list. */
export { MealRead } from "./ui/MealRead"
export { PlanScreen } from "./ui/PlanScreen"
