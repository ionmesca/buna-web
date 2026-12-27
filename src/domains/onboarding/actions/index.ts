// Onboarding's actions (metadata only; handlers load on first use). Web-only names: no backend MCP
// tool does these jobs whole. A browser agent can run a household's first steps with them in order:
// set_up_household, then suggest_first_meals, then plan_my_meals (or skip_onboarding).
import { defineAction } from "@/actions"
import {
	planMyMealsInput,
	setUpHouseholdInput,
	skipOnboardingInput,
	suggestFirstMealsInput,
} from "./inputs"

export const setUpHousehold = defineAction({
	name: "set_up_household",
	title: "Save who's at the table",
	description:
		"Use when a new household says who is at the table and what to keep off. Sets the default servings to the headcount, adds each person to the people notes, and writes one safety line per pick, so every later plan avoids it. Run it before suggest_first_meals.",
	phase: "orient",
	input: setUpHouseholdInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	// Repeating it adds nothing: people and safety lines already written are skipped.
	idempotent: "natural",
	load: () => import("../handlers/set-up-household"),
})

export const suggestFirstMeals = defineAction({
	name: "suggest_first_meals",
	title: "Suggest the first meals",
	description:
		"Use when a new household is ready for its first plan. Picks one dinner a day from the household's recipes, then the shared catalog, avoiding everything kept off, and returns them as suggestions to plan. Returns no suggestions when there are no recipes to pick from.",
	phase: "plan",
	input: suggestFirstMealsInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "none",
	untrusted: true,
	load: () => import("../handlers/suggest-first-meals"),
})

export const planMyMeals = defineAction({
	name: "plan_my_meals",
	title: "Plan my meals",
	description:
		"Use when the person keeps suggested first meals and wants them in the Plan. Adds each one in order; one that cannot be added is reported and the rest still land. Planning the same suggestion twice adds it once.",
	phase: "plan",
	input: planMyMealsInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	idempotent: "natural",
	load: () => import("../handlers/plan-my-meals"),
})

export const skipOnboarding = defineAction({
	name: "skip_onboarding",
	title: "Skip for now",
	description:
		"Use when the person would rather start with an empty Plan than set up now. Buna notes that it does not know the house yet and keeps its first ideas careful.",
	phase: "orient",
	input: skipOnboardingInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "none",
	palette: false,
	load: () => import("../handlers/skip-onboarding"),
})
