// Shopping's actions (metadata; handlers load on first use). Names reuse the backend MCP tool when
// the job matches (toggle, add, delete, clear checked, pantry add/update/remove); web-only verbs
// cover what the screen does that no tool does (a section's bulk check, clear and remove, the
// grouping, "I'm out", the + tiles). Every write passes the operation id as the backend run id,
// so Undo (undo_run) reverses exactly this run, even after a retry.
import { defineAction } from "@/actions"
import * as input from "./inputs"

export const toggleShoppingItem = defineAction({
	name: "toggle_shopping_item",
	title: "Check off an item",
	description:
		"Use when the person has an item in the cart, or wants a checked item back on the list. Checking a line checks every row behind it.",
	phase: "shop",
	input: input.toggleShoppingItemInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	shortcut: { key: "x", scope: "row" },
	load: () => import("./handlers/toggle-shopping-item"),
})

export const haveShoppingItem = defineAction({
	name: "have_shopping_item",
	title: "Already have it",
	description:
		"Use when the person has an item of the list at home already: it is checked off and kept in the pantry, in one change that Undo takes back.",
	phase: "shop",
	input: input.haveShoppingItemInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	agent: false,
	load: () => import("./handlers/have-shopping-item"),
})

export const tickSharedItem = defineAction({
	name: "tick_shared_item",
	title: "Check off an item on a shared list",
	description:
		"Use when a guest who opened a list's link has an item in the cart, or wants it back on the list.",
	phase: "shop",
	input: input.tickSharedItemInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => import("./handlers/tick-shared-item"),
})

export const addShoppingItem = defineAction({
	name: "add_shopping_item",
	title: "Add an item to the list",
	description:
		"Use when the person wants to buy something that is not on the Shopping list yet. Adds one item by name to the active list (starting one if needed); a name already on the list merges into it.",
	phase: "shop",
	input: input.addShoppingItemInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/add-shopping-item"),
})

export const deleteShoppingItem = defineAction({
	name: "delete_shopping_item",
	title: "Remove an item",
	description:
		"Use when the person does not want an item at all. The item leaves the list and stays off it while the meal behind it keeps that recipe. To tidy away bought items, clear checked items instead.",
	phase: "shop",
	input: input.deleteShoppingItemInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	untrusted: true,
	load: () => import("./handlers/delete-shopping-item"),
})

export const clearCheckedShoppingItems = defineAction({
	name: "clear_checked_shopping_items",
	title: "Clear checked items",
	description:
		"Use when the person is back from the shop: every checked item leaves the list. Clearing is tidy, not a refusal: an item a planned meal still needs can come back.",
	phase: "shop",
	input: input.clearCheckedShoppingItemsInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/clear-checked"),
})

export const clearCheckedItems = defineAction({
	name: "clear_checked_items",
	title: "Clear checked items in a section",
	description:
		"Use when the person wants the checked items of one section (an aisle or a recipe) off the list. Only items that are checked go.",
	phase: "shop",
	input: input.clearCheckedItemsInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/clear-checked"),
})

export const checkShoppingItems = defineAction({
	name: "check_shopping_items",
	title: "Check or uncheck a section",
	description:
		"Use when the person wants every item of one section checked off, or all of them back on the list.",
	phase: "shop",
	input: input.checkShoppingItemsInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	load: () => import("./handlers/check-shopping-items"),
})

export const removeShoppingItems = defineAction({
	name: "remove_shopping_items",
	title: "Remove a section's items",
	description:
		"Use when the person wants none of a section's items. Each leaves the list and stays off it while its meal keeps that recipe. Pass only items no other section needs.",
	phase: "shop",
	input: input.removeShoppingItemsInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/remove-shopping-items"),
})

export const setShoppingGrouping = defineAction({
	name: "set_shopping_grouping",
	title: "Group the list",
	description:
		"Use when the person wants the list by aisle (the store walk) or by recipe (what each meal needs). The choice is kept on the list for the whole household.",
	phase: "shop",
	input: input.setShoppingGroupingInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	load: () => import("./handlers/set-shopping-grouping"),
})

export const pantryOut = defineAction({
	name: "pantry_out",
	title: "Mark a staple as run out",
	description:
		"Use when the person has run out of something the list left off because the pantry had it. The staple leaves the pantry and goes on the Shopping list.",
	phase: "shop",
	input: input.pantryOutInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	// Setting state, but never retried: the backend mints a fresh run id per call, so a retry after
	// a lost answer lands as "already out" with no run id, and the toast would lose its Undo.
	idempotent: "none",
	load: () => import("./handlers/pantry-out"),
})

export const addPantryItems = defineAction({
	name: "add_pantry_items",
	title: "Add to pantry",
	description:
		"Use when the household has something on hand that the list should leave off. A name already in the pantry is kept, not doubled.",
	phase: "shop",
	input: input.addPantryItemsInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/add-pantry-items"),
})

export const updatePantryItem = defineAction({
	name: "update_pantry_item",
	title: "Move a pantry item",
	description: "Use when a pantry item should move between Staples (always kept) and Usually have.",
	phase: "shop",
	input: input.updatePantryItemInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "none",
	load: () => import("./handlers/update-pantry-item"),
})

export const removePantryItem = defineAction({
	name: "remove_pantry_item",
	title: "Remove from the pantry",
	description: "Use when the household no longer keeps an item on hand.",
	phase: "shop",
	input: input.removePantryItemInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	untrusted: true,
	load: () => import("./handlers/remove-pantry-item"),
})

// The + sheet's Shopping tiles (native PlusMenuPages.shopping, main first by position). Adding
// needs a name, so the tiles open the room's drawers through the URL (`?sheet=`), the same way
// Plan opens add-meal; From a recipe goes to the Library, where every Read page has the cart.
const open = (path: string) => async () => ({
	default: (await import("./handlers/open")).navigateTo(path),
})

export const openAddItem = defineAction({
	name: "open_add_item",
	title: "Add item",
	description: "Use when the person wants to type something to buy onto the Shopping list.",
	phase: "shop",
	input: input.openShoppingSheetInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	plusTile: { room: "shopping", order: 1, icon: "add", label: "Add item" },
	load: open("/shopping?sheet=add-item"),
})

export const openAddPantry = defineAction({
	name: "open_add_pantry",
	title: "Add to pantry",
	description: "Use when the person wants to type something the household has on hand.",
	phase: "shop",
	input: input.openShoppingSheetInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	plusTile: { room: "shopping", order: 2, icon: "pantry", label: "Add to pantry" },
	load: open("/shopping?tab=pantry&sheet=add-pantry"),
})

export const openFromRecipe = defineAction({
	name: "open_from_recipe",
	title: "Add from a recipe",
	description:
		"Use when the person wants a recipe's ingredients on the list: opens the Library, where a recipe's page adds what is missing.",
	phase: "shop",
	input: input.openShoppingSheetInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	plusTile: { room: "shopping", order: 3, icon: "recipe", label: "From a recipe" },
	load: open("/library"),
})
