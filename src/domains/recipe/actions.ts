// The recipe domain's actions (metadata; handlers load on first use). `add_cook_log` and
// `update_recipe` are the MCP tools of those names (Mark as cooked off the plan; the editor's Save).
// `write_recipe` opens the editor blank and `create_recipe` is its Save. `dismiss_import_notice` closes an import's note; `edit_recipe` opens the editor. Both writes are acknowledged like native's toasts
// ("Marked as cooked", "Added 5 to shopping list" with Undo, since that one returns a run). The rest are web verbs: add the missing
// ingredients to the list, open a recipe, open Plan's add-meal sheet with it. The menu's other rows run
// Plan's and Library's actions by name (set_slot_status, remove_slot, file_recipes, delete_recipe).
import { defineAction } from "@/actions"
import { withoutAssistant } from "@/backend"
import {
	addCookLogInput,
	addMissingToListInput,
	createRecipeInput,
	dismissImportNoticeInput,
	editRecipeInput,
	openRecipeInput,
	planRecipeInput,
	updateRecipeInput,
	writeRecipeInput,
} from "./inputs"
import { recipeOnScreen } from "./screen"

export const addCookLog = defineAction({
	name: "add_cook_log",
	title: "Mark as cooked",
	description:
		"Use when the household cooked a recipe that was not a planned meal. Records one cook in its history and its made count. For a planned meal, decide the meal as cooked instead.",
	phase: "review",
	input: addCookLogInput,
	effect: "write",
	risk: "benign-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/add-cook-log"),
})

export const addMissingToList = defineAction({
	name: "add_missing_to_list",
	title: "Add missing ingredients to the list",
	description:
		"Use when the person wants a recipe's ingredients that are not in the pantry on the Shopping list, scaled to the servings they chose. Not for a planned meal: its ingredients are already on the list.",
	phase: "shop",
	input: addMissingToListInput,
	effect: "write",
	risk: "benign-write",
	confirm: "undo",
	idempotent: "natural",
	available: ({ screen, input }) => {
		const recipe = recipeOnScreen(screen)
		// Another recipe than the one on screen, asked for by name: the screen has no say.
		if (input?.recipeId && input.recipeId !== recipe?.recipeId) return true
		return recipe === undefined || (recipe.slotId === undefined && recipe.missing > 0)
	},
	plusTile: { room: "recipe", order: 2, icon: "addToShopping", label: "Add missing" },
	load: () => import("./handlers/add-missing-to-list"),
})

export const dismissImportNotice = defineAction({
	name: "dismiss_import_notice",
	title: "Close an import's note",
	description:
		"Use when the person has read the note an import left on a recipe (Buna wrote the steps, the post had no method, or Buna estimated amounts) and wants it gone. It stays closed.",
	phase: "review",
	input: dismissImportNoticeInput,
	effect: "write",
	risk: "benign-write",
	// Closing the note is its own acknowledgement: it goes at once (native's optimistic close).
	confirm: "none",
	idempotent: "natural",
	load: () => import("./handlers/dismiss-import-notice"),
})

export const editRecipe = defineAction({
	name: "edit_recipe",
	title: "Edit recipe",
	description: "Use when the person wants to edit a recipe.",
	phase: "review",
	input: editRecipeInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	load: async () => ({ default: (await import("./handlers/navigate")).editRecipe }),
})

// A recipe of one's own, where there is no assistant to tell it to.
export const writeRecipe = defineAction({
	name: "write_recipe",
	available: withoutAssistant,
	title: "Write a recipe",
	description: "Use when the person wants to write a new recipe of their own.",
	phase: "plan",
	input: writeRecipeInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	plusTile: { room: "library", order: 2, icon: "edit", label: "Write a recipe" },
	load: async () => ({ default: (await import("./handlers/navigate")).writeRecipe }),
})

export const createRecipe = defineAction({
	name: "create_recipe",
	available: withoutAssistant,
	title: "Save a new recipe",
	description: "Use when the person saves a recipe they wrote.",
	phase: "plan",
	input: createRecipeInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/create-recipe"),
})

// The editor's Save. Reversible on the backend, so it is acknowledged with Undo.
export const updateRecipe = defineAction({
	name: "update_recipe",
	title: "Save recipe",
	description: "Use when the person saves the recipe editor.",
	phase: "review",
	input: updateRecipeInput,
	effect: "write",
	risk: "benign-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/update-recipe"),
})

export const openRecipe = defineAction({
	name: "open_recipe",
	title: "Open a recipe",
	description:
		"Use when the person wants to read a recipe: its ingredients, steps, facts and history. Pass the planned meal it belongs to, if any.",
	phase: "orient",
	input: openRecipeInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	load: async () => ({ default: (await import("./handlers/navigate")).openRecipe }),
})

export const planRecipe = defineAction({
	name: "plan_recipe",
	title: "Add to plan",
	description:
		"Use when the person wants to put a recipe on the plan. Opens the Plan's add-meal sheet with it chosen, to pick the day and meal.",
	phase: "plan",
	input: planRecipeInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	// A recipe that is already a plan meal is the plan's to move (its sheet, Swap), not to add again.
	available: ({ screen }) => recipeOnScreen(screen)?.slotId === undefined,
	plusTile: { room: "recipe", order: 1, icon: "addToPlan", label: "Add to plan" },
	load: async () => ({ default: (await import("./handlers/navigate")).planRecipe }),
})
