// Onboarding's actions (metadata only; handlers load on first use). A browser agent can run a
// household's first steps with them in order: set_up_kitchen, then choose_dinners (or skip_onboarding).
import { defineAction } from "@/actions"
import {
	addTastesInput,
	changePersonInput,
	chooseDinnersInput,
	keepHabitInput,
	removePersonInput,
	setUpKitchenInput,
	skipOnboardingInput,
} from "./inputs"

export const setUpKitchen = defineAction({
	name: "set_up_kitchen",
	title: "Save who eats here",
	description:
		"Use when a new household says who eats here and what they can't eat. Every later plan avoids it. Safe to repeat: it says who is here now. Run it before choose_dinners.",
	phase: "orient",
	input: setUpKitchenInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	load: () => import("../handlers/set-up-kitchen"),
})

export const chooseDinners = defineAction({
	name: "choose_dinners",
	title: "Plan the first dinners",
	description:
		"Use when a new household chose the dishes it would eat. The first three become dinner, and Buna learns what kinds they like from all of them. Without dishes, Buna suggests three.",
	phase: "plan",
	input: chooseDinnersInput,
	effect: "write",
	risk: "benign-write",
	// The next page shows what was learned and planned; going back and choosing again takes it back.
	confirm: "none",
	idempotent: "key",
	load: () => import("../handlers/choose-dinners"),
})

export const changePerson = defineAction({
	name: "change_person",
	title: "Change a person",
	description:
		"Use when somebody who eats here gets another name or picture, or can or can't eat something.",
	phase: "orient",
	input: changePersonInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	palette: false,
	load: () => import("../handlers/change-person"),
})

export const removePerson = defineAction({
	name: "remove_person",
	title: "Remove a person",
	description:
		"Use when somebody doesn't eat here. They leave with what is known about them; everyone else stays.",
	phase: "orient",
	input: removePersonInput,
	effect: "write",
	risk: "benign-write",
	confirm: "undo",
	idempotent: "natural",
	palette: false,
	load: () => import("../handlers/remove-person"),
})

export const keepHabit = defineAction({
	name: "keep_habit",
	title: "Keep or drop a habit",
	description:
		"Use when something Buna noted about the household, a like or a guess, is wrong after all, or right again.",
	phase: "orient",
	input: keepHabitInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	palette: false,
	load: () => import("../handlers/keep-habit"),
})

export const addTastes = defineAction({
	name: "add_tastes",
	title: "Add what they like",
	description:
		"Use when somebody says what this household likes, or doesn't like, to eat. Not for allergies: change_person has those.",
	phase: "orient",
	input: addTastesInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	palette: false,
	load: () => import("../handlers/add-tastes"),
})

export const skipOnboarding = defineAction({
	name: "skip_onboarding",
	title: "Skip for now",
	description: "Use when the person would rather start with an empty Plan than set up now.",
	phase: "orient",
	input: skipOnboardingInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "none",
	palette: false,
	load: () => import("../handlers/skip-onboarding"),
})
