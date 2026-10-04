// What the Read page publishes as screen context (key "recipe"), and how actions read it back:
// the + tiles and shortcuts act on the recipe on screen when their input names none.
import type { ScreenContextReader } from "@/context"

export const SCREEN_KEY = "recipe"

export interface RecipeOnScreen {
	recipeId: string
	title: string
	/** The planned meal the page was opened from. */
	slotId?: string
	dishId?: string
	/** Ingredients with a quantity the pantry does not hold (0 with a meal context: the plan owns the list). */
	missing: number
	/** The serves stepper's count: Cook and Add missing scale to it. */
	servings?: number
}

export function recipeOnScreen(screen: ScreenContextReader): RecipeOnScreen | undefined {
	const value = screen.read().data[SCREEN_KEY]
	if (!value || typeof value !== "object" || Array.isArray(value)) return undefined
	const { recipeId, title, slotId, dishId, missing, servings } = value as Record<string, unknown>
	if (typeof recipeId !== "string" || typeof title !== "string") return undefined
	return {
		recipeId,
		title,
		slotId: typeof slotId === "string" ? slotId : undefined,
		dishId: typeof dishId === "string" ? dishId : undefined,
		missing: typeof missing === "number" ? missing : 0,
		servings: typeof servings === "number" ? servings : undefined,
	}
}
