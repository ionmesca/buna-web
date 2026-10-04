/**
 * Library: recipes, collections and imports.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S5. Words: CONTEXT.md.
 *
 * Onboarding's "Bring a few recipes" step (S2) uses `import_recipe` and `save_import` by name
 * through the runner, `useImports` / `useImportJob` for the live cards, and the screens below.
 */
import {
	cancelImport,
	createCollection,
	deleteCollection,
	deleteRecipe,
	destroyRecipe,
	ensureTrialCollection,
	fileRecipes,
	importRecipe,
	openImport,
	openNewCollection,
	renameCollection,
	restoreCollection,
	restoreRecipe,
	retryImport,
	saveImport,
	unfileRecipes,
} from "./actions"

export { useImportJob, useImports } from "./data"
export { readImportJob } from "./reads"
export type { ImportJob, ImportStatus } from "./types"

/** Every Library action, for the catalogue (src/app/catalog.ts). */
export const libraryActions = [
	openImport,
	openNewCollection,
	importRecipe,
	cancelImport,
	retryImport,
	saveImport,
	createCollection,
	renameCollection,
	deleteCollection,
	restoreCollection,
	fileRecipes,
	unfileRecipes,
	ensureTrialCollection,
	deleteRecipe,
	restoreRecipe,
	destroyRecipe,
] as const
