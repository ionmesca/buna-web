/**
 * Library: recipes, collections and imports.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S5. Words: CONTEXT.md.
 *
 * A recipe's Read page (S6) gets Want to Try and the collection picker from `useRecipeFiling`.
 * Onboarding's "Bring a few recipes" step (S2) uses `import_recipe` and `save_import` by name
 * through the runner, `useImports` / `useImportJob` for the live cards, and the screens below.
 * The routes render `libraryScreens` (one name, so the interface stays small).
 */
import {
	cancelImport,
	createCollection,
	deleteCollection,
	deleteRecipe,
	destroyRecipe,
	ensureTrialCollection,
	fileRecipes,
	importIntoHousehold,
	importRecipe,
	removeImport,
	renameCollection,
	restoreCollection,
	restoreRecipe,
	retryImport,
	saveImport,
	unfileRecipes,
} from "./actions"
import {
	openActivity,
	openCollection,
	openImport,
	openImports,
	openNewCollection,
	reviewImport,
} from "./navigation"
import { addStarterRecipe, addStarterRecipes } from "./starters"

export { useImportJob, useImports, useRecipeSeed } from "./data"
export { useLibraryMatches } from "./matches"
export type { ImportJob } from "./types"
export { CollectionPicker } from "./ui/CollectionPicker"
export { ImportCard } from "./ui/ImportCard"
export { ImportReview } from "./ui/ImportReview"
export { SidebarCollections } from "./ui/SidebarCollections"
export { useRecipeFiling } from "./ui/useRecipeFiling"

/** Every Library action, for the catalogue (src/app/catalog.ts). */
export const libraryActions = [
	openImport,
	openNewCollection,
	importRecipe,
	importIntoHousehold,
	addStarterRecipes,
	addStarterRecipe,
	cancelImport,
	retryImport,
	removeImport,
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
	openCollection,
	openImports,
	reviewImport,
	openActivity,
] as const

/** The Library's pages, for its routes: the Library, a collection, Imports and Activity. A
 *  namespace of re-exports, never an object built here: an object would make every screen part of
 *  this module, which the catalogue loads up front. */
export * as libraryScreens from "./screens"
