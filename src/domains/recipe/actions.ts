// The recipe domain's actions (metadata; handlers load on first use). `add_cook_log` is the MCP
// tool of that name (Mark as made, off the plan). Both writes are acknowledged like native's toasts
// ("Marked as made", "Added 5 to shopping list" with Undo, since that one returns a run). The rest are web verbs: add the missing
// ingredients to the list, open a recipe, open the add-to-plan sheet. The menu's other rows run
// Plan's and Library's actions by name (set_slot_status, remove_slot, file_recipes, delete_recipe).
import { defineAction } from "@/actions"
import { addCookLogInput, addMissingToListInput, openRecipeInput, planRecipeInput } from "./inputs"
import { recipeOnScreen } from "./screen"

export const addCookLog = defineAction({
	name: "add_cook_log",
	title: "Mark as made",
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
	available: ({ screen }) => {
		const recipe = recipeOnScreen(screen)
		return recipe === undefined || (recipe.slotId === undefined && recipe.missing > 0)
	},
	plusTile: { room: "recipe", order: 2, icon: "addToShopping", label: "Add missing" },
	load: () => import("./handlers/add-missing-to-list"),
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
		"Use when the person wants to put a recipe on the plan. Opens the day and meal picker for it.",
	phase: "plan",
	input: planRecipeInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	// Off until the when-picker (`?sheet=add-to-plan`) is built: the tile would open nothing. Then:
	// available unless the recipe on screen is already a plan meal (recipeOnScreen(screen).slotId).
	available: () => false,
	plusTile: { room: "recipe", order: 1, icon: "addToPlan", label: "Add to plan" },
	load: async () => ({ default: (await import("./handlers/navigate")).planRecipe }),
})
