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
	createRecipe,
	dismissImportNotice,
	editRecipe,
	openRecipe,
	planRecipe,
	updateRecipe,
	writeRecipe,
} from "./actions"

/** Every recipe action, for the catalogue (src/app/catalog.ts). */
export const recipeActions = [
	addCookLog,
	addMissingToList,
	createRecipe,
	dismissImportNotice,
	editRecipe,
	openRecipe,
	planRecipe,
	updateRecipe,
	writeRecipe,
] as const

export { type Recipe, recipeQuery } from "./data"
export { recipeMenuItems } from "./menu"
export { recipePath } from "./path"
export type { MealState } from "./rules"
/** The recipe on screen (a Read page's "recipe" context): Cook and the C key act on it. */
export { recipeOnScreen } from "./screen"
/** The recipe editor (the /recipes/$recipeId/edit and /recipes/new routes): it loads with them. */
export { RecipeEditor } from "./ui/EditScreen"
export { ReadPage } from "./ui/ReadPage"
export { RecipeMenuArea, RecipeMore } from "./ui/RecipeMenuArea"
export type { ReadPlan } from "./ui/read-actions"
