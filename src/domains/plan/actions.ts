// Plan's actions (metadata; handlers load on first use). Names follow the backend MCP tools when
// the job matches (set_slot_status, save_cook_feedback, swap_slot_alternative, replace_slot,
// move_calendar_slots);
// remove_slot and open_add_meal are web verbs. Cook's Done calls set_slot_status and
// save_cook_feedback by name through the runner.
import { defineAction } from "@/actions"
import {
	acceptAllergyClashInput,
	moveCalendarSlotsInput,
	openAddMealInput,
	removeSlotInput,
	replaceSlotInput,
	saveCookFeedbackInput,
	setSlotStatusInput,
	swapSlotAlternativeInput,
} from "./inputs"

export const setSlotStatus = defineAction({
	name: "set_slot_status",
	title: "Decide a meal",
	description:
		"Use when the person keeps, skips, cooks or un-cooks planned meals, or one dish of a meal. Name the dish for a meal of several, or every dish is decided.",
	phase: "plan",
	input: setSlotStatusInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/set-slot-status"),
})

/** A person's word only: no agent may say an allergy is fine, so it is no tool and no command. */
export const acceptAllergyClash = defineAction({
	name: "accept_allergy_clash",
	title: "Say a dish is fine",
	description:
		"Use when the person says a planned dish is fine although it clashes with an allergy the household saved. It covers that dish on that evening, for the clashes they were shown.",
	phase: "plan",
	input: acceptAllergyClashInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	idempotent: "none",
	agent: false,
	palette: false,
	load: () => import("./handlers/accept-allergy-clash"),
})

export const saveCookFeedback = defineAction({
	name: "save_cook_feedback",
	title: "Save how it went",
	description:
		"Use when the person rates a cooked meal or one of its dishes, or leaves a note for next time. The dish must be cooked first.",
	phase: "review",
	input: saveCookFeedbackInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "none",
	load: () => import("./handlers/save-cook-feedback"),
})

export const swapSlotAlternative = defineAction({
	name: "swap_slot_alternative",
	title: "Swap a meal",
	description:
		"Use when the person picks one of the other options the agent already offered for a meal still ahead. The shopping list follows.",
	phase: "plan",
	input: swapSlotAlternativeInput,
	effect: "write",
	risk: "benign-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/swap-slot-alternative"),
})

export const replaceSlot = defineAction({
	name: "replace_slot",
	title: "Add a meal",
	description:
		"Use when the person puts a Library recipe or a quick meal on a day and meal of the plan. A day and meal that already hold food gain another dish; nothing there is replaced.",
	phase: "plan",
	input: replaceSlotInput,
	effect: "write",
	risk: "benign-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/replace-slot"),
})

export const removeSlot = defineAction({
	name: "remove_slot",
	title: "Remove a meal",
	description:
		"Use when the person takes a meal, or one dish of a meal, off the plan. It is deleted, not skipped. Cooked meals stay.",
	phase: "plan",
	input: removeSlotInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/remove-slot"),
})

export const moveCalendarSlots = defineAction({
	name: "move_calendar_slots",
	title: "Move a meal",
	description:
		"Use when the person moves a meal that is not cooked to another day or meal type. A meal already there swaps places with it, never overwritten. The meal keeps its groceries; nothing is asked for again.",
	phase: "plan",
	input: moveCalendarSlotsInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	idempotent: "none",
	load: () => import("./handlers/move-calendar-slots"),
})

export const openAddMeal = defineAction({
	name: "open_add_meal",
	title: "Add a meal",
	description:
		"Use when the person wants to choose a recipe or type a quick meal for a day of the plan, or to put a known recipe on the plan (give its recipeId; they pick the day and meal). Opens the add-meal sheet.",
	phase: "plan",
	input: openAddMealInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	plusTile: { room: "plan", order: 1, icon: "add", label: "Add a meal" },
	load: () => import("./handlers/open-add-meal"),
})
