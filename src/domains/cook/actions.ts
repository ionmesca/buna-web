// Cook's actions (metadata; handlers load with the Cook room). finish_cooking is the one write a
// cook makes, with two branches (plan 1.7): from a planned meal it decides that dish cooked through
// Plan's set_slot_status, then, only when the person left a thumb or a note, saves it through
// save_cook_feedback; from the Library it records one cook log with the note and thumbs. Done
// keeps one operation id per screen, so a retry or a double tap records one cook.
// start_cook opens Cook for the recipe open on the Read page (its Cook button, the C key, the
// palette, an agent looking at it), with the meal the page was opened from.
import { defineAction } from "@/actions"
import { finishCookingInput, startCookInput } from "./actions/inputs"
import { recipeOnRead } from "./actions/on-read"

export const finishCooking = defineAction({
	name: "finish_cooking",
	title: "Finish cooking",
	description:
		"Use when the person has finished cooking a recipe. For a planned meal it marks that dish cooked and saves any thumbs or note on it; for a recipe cooked from the Library it records one cook with the note and thumbs.",
	phase: "cook",
	input: finishCookingInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "key",
	load: () => import("./handlers/finish-cooking"),
})

export const startCook = defineAction({
	name: "start_cook",
	title: "Start cooking",
	description:
		"Use when the person wants to cook the recipe open on screen step by step. Opens Cook mode for it, with the planned meal it was opened from, so finishing marks that dish cooked.",
	phase: "cook",
	input: startCookInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	available: ({ screen }) => recipeOnRead(screen) !== undefined,
	shortcut: { key: "c", scope: "global" },
	load: () => import("./handlers/start-cook"),
})
