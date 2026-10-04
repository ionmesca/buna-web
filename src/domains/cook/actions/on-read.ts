// The recipe open on the Read page, read back from screen context (S6 publishes it under "recipe").
// Lives beside the action metadata (first chunk) because start_cook's availability asks it.
import type { ScreenContextReader } from "@/context"

/** The recipe the Read page publishes as screen context (key "recipe", S6), if one is open. */
export function recipeOnRead(
	screen: ScreenContextReader,
): { recipeId: string; slotId?: string; dishId?: string; servings?: number } | undefined {
	const value = screen.read().data.recipe
	if (!value || typeof value !== "object" || Array.isArray(value)) return undefined
	const { recipeId, slotId, dishId, servings } = value
	if (typeof recipeId !== "string" || !recipeId) return undefined
	return {
		recipeId,
		slotId: typeof slotId === "string" ? slotId : undefined,
		dishId: typeof dishId === "string" ? dishId : undefined,
		servings: typeof servings === "number" && Number.isInteger(servings) ? servings : undefined,
	}
}
