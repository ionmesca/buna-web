/**
 * Library: recipes, collections and imports.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S5. Words: CONTEXT.md.
 *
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
	importRecipe,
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
import { ActivityScreen } from "./ui/ActivityScreen"
import { CollectionScreen } from "./ui/CollectionScreen"
import { ImportsScreen } from "./ui/ImportsScreen"
import { LibraryScreen } from "./ui/LibraryScreen"

export { useImportJob, useImports } from "./data"
export { readImportJob } from "./reads"
export type { ImportJob } from "./types"
export { CollectionPicker } from "./ui/CollectionPicker"
export { ImportCard } from "./ui/ImportCard"
export { ImportReview } from "./ui/ImportReview"
export { SidebarCollections } from "./ui/SidebarCollections"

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
	openCollection,
	openImports,
	reviewImport,
	openActivity,
] as const

/** The Library's pages, for its routes: the Library, a collection, Imports and Activity. */
export const libraryScreens = {
	Library: LibraryScreen,
	Collection: CollectionScreen,
	Imports: ImportsScreen,
	Activity: ActivityScreen,
}
