/**
 * Recipe: the Read page, its reads and actions, the one recipe menu, and the recipe editor.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S6. Words: CONTEXT.md (Read page, Recipe, Plate, Units lens).
 */
import {
	addCookLog,
	addMissingToList,
	dismissImportNotice,
	editRecipe,
	openRecipe,
	planRecipe,
	updateRecipe,
} from "./actions"

/** Every recipe action, for the catalogue (src/app/catalog.ts). */
export const recipeActions = [
	addCookLog,
	addMissingToList,
	dismissImportNotice,
	editRecipe,
	openRecipe,
	planRecipe,
	updateRecipe,
] as const

export { type Recipe, recipeQuery } from "./data"
export { recipeMenuItems } from "./menu"
export { recipePath } from "./path"
export type { MealState } from "./rules"
/** The recipe on screen (a Read page's "recipe" context): Cook and the C key act on it. */
export { recipeOnScreen } from "./screen"
/** The recipe editor (the /recipes/$recipeId/edit route): it loads with that route. */
export { RecipeEditor } from "./ui/EditScreen"
export { ReadPage } from "./ui/ReadPage"
export { RecipeMenu } from "./ui/RecipeMenu"
export { type RecipeInList, RecipeMenuArea, RecipeMore } from "./ui/RecipeMenuArea"
export type { ReadPlan } from "./ui/read-actions"
