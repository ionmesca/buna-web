// The slot glyphs (web prototype SLOT_ICON): a grid card's meal line and a wide row's slot column.
import type { IconName } from "@/design-system/icons/Icon"
import type { MealType } from "../rows"

export const MEAL_ICON: Record<MealType, IconName> = {
	breakfast: "breakfast",
	lunch: "lunch",
	dinner: "dinner",
	snack: "coffee",
}
