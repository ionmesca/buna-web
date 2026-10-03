// Plan's shared actions (S3 owns; interface stub by P0.3). Cook's Done calls these by name through
// the runner. Unavailable until S3 builds the handlers.
import { defineAction } from "@/actions"
import { saveCookFeedbackInput, setSlotStatusInput } from "./inputs"

const notBuilt = async () => ({
	default: {
		run: async () => ({ ok: false as const, code: "not_built", message: "This isn't ready yet." }),
	},
})

export const setSlotStatus = defineAction({
	name: "set_slot_status",
	title: "Decide a meal",
	description:
		"Use when the person accepts, skips, cooks or un-cooks planned meals, or one dish of a meal.",
	phase: "plan",
	input: setSlotStatusInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	idempotent: "none",
	available: () => false,
	load: notBuilt,
})

export const saveCookFeedback = defineAction({
	name: "save_cook_feedback",
	title: "Save how it went",
	description:
		"Use when the person rates a cooked meal or one of its dishes, or leaves a note for next time.",
	phase: "review",
	input: saveCookFeedbackInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "none",
	available: () => false,
	load: notBuilt,
})
