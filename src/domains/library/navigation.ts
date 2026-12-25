// The Library's navigations: the + tiles open a sheet (the sheet collects the input and runs the
// write), and a shelf, the Imports page or a review opens by address. They move the person, so only
// a person's own tap, key or palette pick runs them (the runner keeps agents from navigating).

import { defineAction } from "@/actions"
import { assistantAvailable } from "@/backend"
import { collectionInput, importJobInput, noInput } from "./inputs"

const to = (path: (input: Record<string, string>) => string) => async () => ({
	default: {
		run: async (ctx: { navigate(to: string): void }, input: Record<string, string>) => {
			ctx.navigate(path(input))
			return { ok: true as const, summary: "Opened" }
		},
	},
})

const navigation = {
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
} as const

export const openImport = defineAction({
	name: "open_import",
	available: assistantAvailable,
	title: "Import recipe",
	description:
		"Use when the person wants to bring recipes in from one link or many, or by pasting the recipe text.",
	phase: "plan",
	input: noInput,
	...navigation,
	// A door on the Plan too (native PlusMenuPages.plan "Import"): recipes in, then onto the days.
	plusTile: [
		{ room: "library", order: 1, icon: "link", label: "Import" },
		{ room: "plan", order: 3, icon: "link", label: "Import" },
	],
	load: to(() => "/library?sheet=import"),
})

export const openNewCollection = defineAction({
	name: "open_new_collection",
	title: "New collection",
	description: "Use when the person wants to name a new collection for their recipes.",
	phase: "plan",
	input: noInput,
	...navigation,
	plusTile: { room: "library", order: 2, icon: "stack", label: "Collection" },
	load: to(() => "/library?sheet=collection"),
})

export const openCollection = defineAction({
	name: "open_collection",
	title: "Open a collection",
	description:
		"Use when the person wants to see one collection's recipes, or the Cooked or Archived shelf (ids cooked and archived).",
	phase: "orient",
	input: collectionInput,
	...navigation,
	load: to((input) => `/library/collections/${encodeURIComponent(input.collectionId ?? "")}`),
})

export const openImports = defineAction({
	name: "open_imports",
	available: assistantAvailable,
	title: "Imports",
	description:
		"Use when the person wants to see their imports: what is coming in, what needs them, and what failed.",
	phase: "orient",
	input: noInput,
	...navigation,
	load: to(() => "/library/imports"),
})

export const reviewImport = defineAction({
	name: "review_import",
	title: "Review an import",
	description:
		"Use when the person wants to check an imported recipe before it joins the Library: its title, servings, ingredients and steps.",
	phase: "plan",
	input: importJobInput,
	...navigation,
	load: to((input) => `/library/imports?review=${encodeURIComponent(input.jobId ?? "")}`),
})

export const openActivity = defineAction({
	name: "open_activity",
	title: "Activity",
	description:
		"Use when the person wants to see what changed in their Library lately, who changed it, and to bring back a deleted collection.",
	phase: "orient",
	input: noInput,
	...navigation,
	load: to(() => "/library/activity"),
})
