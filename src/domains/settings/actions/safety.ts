// A person's answer to a safety rule Buna suggests. Theirs alone (`agent: false`): the backend refuses an
// agent too, since a rule decides what somebody is never served.
import { defineAction } from "@/actions"
import { withConfirmCopy } from "./confirm-copy"
import { dismissSuggestionInput, safetySuggestionInput } from "./inputs"

export const acceptSafetySuggestion = defineAction({
	name: "accept_safety_suggestion",
	title: "Accept a suggested safety rule",
	description:
		"Use when the person agrees with a safety rule Buna suggests, such as an allergy. The rule counts from then on.",
	phase: "orient",
	input: safetySuggestionInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	idempotent: "none",
	agent: false,
	load: () => import("../handlers/accept-safety-suggestion"),
})

/** Asked once more, by name: its button stands beside Add, and a dismissed allergy is gone from the list. */
export const dismissSafetySuggestion = withConfirmCopy(
	defineAction({
		name: "dismiss_safety_suggestion",
		title: "Dismiss a suggested safety rule",
		description: "Use when the person does not want a safety rule Buna suggests.",
		phase: "orient",
		input: dismissSuggestionInput,
		effect: "write",
		risk: "consequential-write",
		confirm: "dialog",
		idempotent: "none",
		agent: false,
		load: () => import("../handlers/dismiss-safety-suggestion"),
	}),
	({ rule }) => ({
		title: `Dismiss “${rule}”?`,
		description: "Nothing changes in your safety rules. This can't be undone.",
		confirmLabel: "Dismiss",
		tone: "destructive",
	}),
)
