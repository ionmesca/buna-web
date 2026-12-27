// The recipes that come with a self-hosted Buna (self-host/catalog), brought into the Library by hand:
// all of them from the + and the empty Library, or the one a Save button at heybuna.com named. Where
// there is an assistant they are its import's work, so these doors leave.
import { defineAction } from "@/actions"
import { withoutAssistant } from "@/backend"
import { noInput, starterRecipeInput } from "./inputs"

const handlers = () => import("./handlers/starters")

/** How many recipes a self-hosted Buna brings (starters.test.ts counts them). */
export const STARTER_COUNT = 259

const addStarters = defineAction({
	name: "add_starter_recipes",
	available: withoutAssistant,
	title: "Add Buna's recipes",
	description:
		"Use when the person wants the recipes that come with Buna in their Library. Ones already there are left alone.",
	phase: "plan",
	input: noInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "dialog",
	idempotent: "natural",
	plusTile: { room: "library", order: 3, icon: "library", label: "Buna's recipes" },
	load: () => handlers().then((m) => ({ default: m.addAll })),
})

export const addStarterRecipes = Object.assign(addStarters, {
	confirmCopy: () => ({
		title: "Add Buna's recipes?",
		description: `${STARTER_COUNT} recipes go into your library. Any you already have stay as they are.`,
		confirmLabel: "Add recipes",
		tone: "affirmative" as const,
	}),
})

export const addStarterRecipe = defineAction({
	name: "add_starter_recipe",
	available: withoutAssistant,
	title: "Save one of Buna's recipes",
	description: "Use when the person saves a recipe from heybuna.com to this Buna.",
	phase: "plan",
	input: starterRecipeInput,
	effect: "write",
	risk: "benign-write",
	confirm: "undo",
	idempotent: "natural",
	load: () => handlers().then((m) => ({ default: m.addOne })),
})
