/**
 * Recipe: the Read page, its reads and actions, and the one recipe menu.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S6. Words: CONTEXT.md (Read page, Recipe, Plate, Units lens).
 */
import { addCookLog, addMissingToList, openRecipe, planRecipe } from "./actions"

/** Every recipe action, for the catalogue (src/app/catalog.ts). */
export const recipeActions = [addCookLog, addMissingToList, openRecipe, planRecipe] as const

export { type CookLogEvent, type Recipe, recipeQuery, useCookHistory, useRecipe } from "./data"
export { recipePath } from "./handlers/navigate"
export {
	MENU_SECTIONS,
	type RecipeMenuContext,
	type RecipeMenuItem,
	recipeMenuItems,
} from "./menu"
export type { MealState } from "./rules"
