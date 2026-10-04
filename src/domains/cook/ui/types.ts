// What Cook mode is given (kept apart so the view, its layout and its controller share it).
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
	onClose: () => void
	onDone: () => void
	onNextDish: (dish: QueueDish) => void
}
