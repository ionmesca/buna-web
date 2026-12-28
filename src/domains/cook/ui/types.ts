// What Cook mode is given (kept apart so the view, its layout and its controller share it).
import type { ActionSource } from "@/actions"
import type { CookRecipe } from "@/backend/schemas/cook"
import type { MealAddress, MealQueue, QueueDish } from "../rules"

export interface CookViewProps {
	recipe: CookRecipe
	meal: MealAddress | undefined
	queue: MealQueue | undefined
	lastNote: string | undefined
	/** 0-based, from the URL. */
	initialStep?: number
	servings?: number
	onStepChange?: (step: number) => void
	/** Out of Cook, back to the page it was opened from. */
	onClose: (how: ActionSource) => void
	/** The last dish is cooked; `planned`, for a meal that is still on the plan. */
	onDone: (planned: boolean) => void
	onNextDish: (dish: QueueDish) => void
}
