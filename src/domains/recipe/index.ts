/**
 * Recipe: the Read page, its reads and actions, and the one recipe menu.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S6. Words: CONTEXT.md (Read page, Recipe, Plate, Units lens).
 */
import {
	addCookLog,
	addMissingToList,
	dismissImportNotice,
	openRecipe,
	planRecipe,
} from "./actions"

/** Every recipe action, for the catalogue (src/app/catalog.ts). */
export const recipeActions = [
	addCookLog,
	addMissingToList,
	dismissImportNotice,
	openRecipe,
	planRecipe,
] as const

export { type Recipe, recipeQuery, useRecipe } from "./data"
export { type RecipeMenuContext, recipeMenuItems } from "./menu"
export { recipePath } from "./path"
export type { MealState } from "./rules"
/** The recipe on screen (a Read page's "recipe" context): Cook and the C key act on it. */
export { recipeOnScreen } from "./screen"
export { ReadPage } from "./ui/ReadPage"
export { RecipeMenu } from "./ui/RecipeMenu"
export type { ReadPlan } from "./ui/read-actions"
