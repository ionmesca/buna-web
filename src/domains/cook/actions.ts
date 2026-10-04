// Cook's actions (metadata; handlers load with the Cook room). finish_cooking is the one write a
// cook makes, with two branches (plan 1.7): from a planned meal it decides that dish cooked through
// Plan's set_slot_status, then, only when the person left a thumb or a note, saves it through
// save_cook_feedback; from the Library it records one cook log with the note and thumbs. Done
// keeps one operation id per screen, so a retry or a double tap records one cook.
// start_cook opens Cook for a recipe (the Read page's Cook button, the palette, an agent).
import { defineAction } from "@/actions"
import { finishCookingInput, startCookInput } from "./inputs"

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
		"Use when the person wants to cook a recipe step by step. Opens Cook mode; pass the planned meal when cooking one, so finishing marks it cooked.",
	phase: "cook",
	input: startCookInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	load: () => import("./handlers/start-cook"),
})
