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

const kitchen = () => import("../handlers/kitchen")

/** Every answer is saved as it is given, and nothing is lost by saying it twice. */
const answer = {
	phase: "orient",
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
} as const
/** Not for the command palette: only its own page shows what it is about. */
const detail = { ...answer, palette: false } as const

export const setUpKitchen = defineAction({
	...answer,
	name: "set_up_kitchen",
	title: "Save who eats here",
	description:
		"Use when a new household says who eats here and what they can't eat. Every later plan avoids it. Safe to repeat. Run it before choose_dinners.",
	input: setUpKitchenInput,
	load: () => kitchen().then((m) => ({ default: m.setUpKitchen })),
})

export const chooseDinners = defineAction({
	name: "choose_dinners",
	title: "Plan the first dinners",
	description:
		"Use when a new household chose the dishes it would eat. The first three become dinner, and Buna learns what kinds they like from all of them.",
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
	...detail,
	name: "change_person",
	title: "Change a person",
	description:
		"Use when somebody who eats here gets another name or picture, or can or can't eat something.",
	input: changePersonInput,
	load: () => kitchen().then((m) => ({ default: m.changePerson })),
})

export const removePerson = defineAction({
	...detail,
	name: "remove_person",
	title: "Remove a person",
	description:
		"Use when somebody doesn't eat here. What is known about them goes too; everyone else stays.",
	input: removePersonInput,
	confirm: "undo",
	load: () => kitchen().then((m) => ({ default: m.removePerson })),
})

export const keepHabit = defineAction({
	...detail,
	name: "keep_habit",
	title: "Keep or drop a habit",
	description:
		"Use when a like or a guess Buna noted about the household is wrong, or right again.",
	input: keepHabitInput,
	load: () => kitchen().then((m) => ({ default: m.keepHabit })),
})

export const addTastes = defineAction({
	...detail,
	name: "add_tastes",
	title: "Add what they like",
	description:
		"Use when somebody says what this household likes, or doesn't like, to eat. Not for allergies: change_person has those.",
	input: addTastesInput,
	load: () => kitchen().then((m) => ({ default: m.addTastes })),
})

export const skipOnboarding = defineAction({
	...detail,
	name: "skip_onboarding",
	title: "Skip for now",
	description: "Use when the person would rather start with an empty Plan than set up now.",
	input: skipOnboardingInput,
	idempotent: "none",
	load: () => import("../handlers/skip-onboarding"),
})
