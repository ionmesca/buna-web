// The Library's actions (metadata; handlers load on first use). Names, phases and risks match the
// backend's MCP tools where the job matches (src/app/catalog.test.ts holds them to it). Writes pass
// the operation id as the backend run id, so Undo (undo_run) reverses exactly this run.
import { defineAction } from "@/actions"
import {
	collectionInput,
	createCollectionInput,
	fileRecipesInput,
	importJobInput,
	importRecipeInput,
	noInput,
	recipeInput,
	renameCollectionInput,
	saveImportInput,
} from "./inputs"

const collections = () => import("./handlers/collections")
const imports = () => import("./handlers/imports")
const recipes = () => import("./handlers/recipes")

export const createCollection = defineAction({
	name: "create_collection",
	title: "Create a collection",
	description:
		"Use when the person wants a new named group of recipes in the Library. Prefer an existing collection when one already fits.",
	phase: "plan",
	input: createCollectionInput,
	effect: "write",
	risk: "benign-write",
	confirm: "undo",
	idempotent: "none",
	load: () => collections().then((m) => ({ default: m.create })),
})

export const renameCollection = defineAction({
	name: "rename_collection",
	title: "Rename a collection",
	description: "Use when the person wants a collection called something else.",
	phase: "plan",
	input: renameCollectionInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	load: () => collections().then((m) => ({ default: m.rename })),
})

export const deleteCollection = defineAction({
	name: "delete_collection",
	title: "Delete a collection",
	description:
		"Use when the person no longer wants a collection. Its recipes stay in the Library, and Undo brings the collection back.",
	phase: "review",
	input: collectionInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	load: () => collections().then((m) => ({ default: m.remove })),
})

export const restoreCollection = defineAction({
	name: "restore_collection",
	title: "Restore a collection",
	description: "Use when the person wants a deleted collection back, with its recipes.",
	phase: "review",
	input: collectionInput,
	effect: "write",
	risk: "benign-write",
	confirm: "undo",
	idempotent: "natural",
	load: () => collections().then((m) => ({ default: m.restore })),
})

export const fileRecipes = defineAction({
	name: "file_recipes",
	title: "Add to a collection",
	description:
		"Use when the person wants recipes in a collection. Filing never hides a recipe from the Library.",
	phase: "plan",
	input: fileRecipesInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	idempotent: "natural",
	load: () => collections().then((m) => ({ default: m.file })),
})

export const unfileRecipes = defineAction({
	name: "unfile_recipes",
	title: "Remove from a collection",
	description: "Use when the person wants recipes out of a collection. They stay in the Library.",
	phase: "review",
	input: fileRecipesInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "natural",
	load: () => collections().then((m) => ({ default: m.unfile })),
})

export const ensureTrialCollection = defineAction({
	name: "ensure_trial_collection",
	title: "Make sure the trial inbox exists",
	description:
		"Use when the Library opens, to make sure the household's Want to Try collection exists.",
	phase: "plan",
	input: noInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => collections().then((m) => ({ default: m.ensureTrial })),
})

export const importRecipe = defineAction({
	name: "import_recipe",
	title: "Import a recipe",
	description:
		"Use when the person brings a recipe from a link, or as text (told, pasted, or a post's caption). It lands in Imports for review before it joins the Library.",
	phase: "plan",
	input: importRecipeInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	untrusted: true,
	load: () => imports().then((m) => ({ default: m.start })),
})

export const cancelImport = defineAction({
	name: "cancel_import",
	title: "Stop an import",
	description: "Use when the person wants an import that is still working or waiting to stop.",
	phase: "plan",
	input: importJobInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "none",
	load: () => imports().then((m) => ({ default: m.cancel })),
})

export const retryImport = defineAction({
	name: "retry_import",
	title: "Try an import again",
	description: "Use when an import failed and the person wants Buna to try it again.",
	phase: "plan",
	input: importJobInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "none",
	load: () => imports().then((m) => ({ default: m.retry })),
})

export const saveImport = defineAction({
	name: "save_import",
	title: "Save a reviewed import",
	description:
		"Use when the person has reviewed an imported recipe and wants it in the Library, with their edits to the title, servings, ingredients or steps.",
	phase: "plan",
	input: saveImportInput,
	effect: "write",
	risk: "benign-write",
	confirm: "undo",
	idempotent: "natural",
	untrusted: true,
	load: () => import("./handlers/save-import"),
})

export const deleteRecipe = defineAction({
	name: "delete_recipe",
	title: "Archive a recipe",
	description:
		"Use when the person wants a recipe out of the Library and out of planning. It stays restorable from Archived.",
	phase: "review",
	input: recipeInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	load: () => recipes().then((m) => ({ default: m.archive })),
})

export const restoreRecipe = defineAction({
	name: "restore_recipe",
	title: "Restore a recipe",
	description: "Use when the person wants an archived recipe back in the Library.",
	phase: "review",
	input: recipeInput,
	effect: "write",
	risk: "benign-write",
	confirm: "undo",
	idempotent: "none",
	load: () => recipes().then((m) => ({ default: m.restore })),
})

export const destroyRecipe = defineAction({
	name: "destroy_recipe",
	title: "Delete a recipe forever",
	description: "Use when the person wants an archived recipe gone for good. It cannot be undone.",
	phase: "review",
	input: recipeInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "dialog",
	idempotent: "none",
	agent: false,
	load: () => recipes().then((m) => ({ default: m.destroy })),
})

/** Opens a Library sheet (the + tiles): the sheet itself collects the input and runs the write. */
const opens = (path: string) => async () => ({
	default: {
		run: async (ctx: { navigate(to: string): void }) => {
			ctx.navigate(path)
			return { ok: true as const, summary: "Opened" }
		},
	},
})

export const openImport = defineAction({
	name: "open_import",
	title: "Import from a link",
	description:
		"Use when the person wants to bring recipes in from one link or many, or by pasting the recipe text.",
	phase: "plan",
	input: noInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	plusTile: { room: "library", order: 1, icon: "link", label: "From a link" },
	load: opens("/library?sheet=import"),
})

export const openNewCollection = defineAction({
	name: "open_new_collection",
	title: "New collection",
	description: "Use when the person wants to name a new collection for their recipes.",
	phase: "plan",
	input: noInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	plusTile: { room: "library", order: 2, icon: "stack", label: "Collection" },
	load: opens("/library?sheet=collection"),
})
