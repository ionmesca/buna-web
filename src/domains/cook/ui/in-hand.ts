// What names a cook that waits in hand: the dish it goes on with, and the way back in.
import type { CookInHand } from "@/lib/cook-in-hand"
import { cookPath, type MealAddress } from "../rules"

export function inHand(
	dish: { recipeId: string; title: string; imageUrl?: string },
	at: { key: string; by: string | null; meal?: MealAddress; servings?: number },
): CookInHand {
	const { key, by, meal, servings } = at
	return {
		key,
		href: cookPath(dish.recipeId, { meal, servings }),
		title: dish.title,
		image: dish.imageUrl,
		recipeId: dish.recipeId,
		...(meal && { slotId: meal.slotId, dishId: meal.dishId }),
		by,
	}
}
