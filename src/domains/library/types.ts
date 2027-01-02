// The Library's words as data (CONTEXT.md › Library). Pure types: readers in reads.ts fill them
// from the backend's rows; screens and rules read only these.

import type { AgentMark } from "@/lib/agent-sites"

/** One recipe as a Library card or row shows it. */
export interface LibraryRecipe {
	id: string
	title: string
	slug?: string
	/** The photo as cards show it (its small copy when there is one); a recipe without one shows the
	 *  picture drawn from its ingredients, else its plate. The Read page reads the full photo itself. */
	imageUrl?: string
	/** `imageUrl` is drawn from the ingredients: a pale picture. */
	drawn?: boolean
	/** Total minutes (or prep + cook) when the recipe says. */
	minutes?: number
	/** By its one name (`cuisineName`). */
	cuisine?: string
	/** What it is mainly made of ("chicken", "beans"), where the backend says. */
	protein?: string
	tags: string[]
	/** How many times the household cooked it. */
	timesMade: number
	lastMadeAt?: number
	/** Newest first sorts by this (the backend's creation time). */
	addedAt: number
	archived: boolean
}

/** A named, household-made group of recipes. */
export interface Collection {
	id: string
	name: string
	/** "Want to Try": the household's trial inbox, recreated when deleted. */
	isTrial: boolean
	count: number
	/** Members, newest filed first. */
	recipeIds: string[]
	sampleTitles: string[]
	/** Up to four member photos, newest first (the mosaic). */
	coverUrls: string[]
	deletedAt?: number
}

/** The backend's own import states (`importTypes.ts`). */
export type ImportStatus = "pending" | "extracting" | "review" | "saved" | "failed" | "cancelled"

export type ImportFailureKind =
	| "unreachable"
	| "no_recipe"
	| "our_side"
	| "client_extraction_required"
	| "login_blocked"
	| "needs_source_input"
	| "unreadable_attachment"

export interface ImportJob {
	id: string
	status: ImportStatus
	/** The page it came from (`url`); absent for pasted text and photos. */
	url?: string
	/** The recipe title once extracted (`extractedData.title`). */
	title?: string
	/** The saved recipe, once saved. */
	recipeId?: string
	/** Calm copy for a failed job. */
	error?: string
	failureKind?: ImportFailureKind
	/** The extracted photo, when there is one. */
	imageUrl?: string
	/** When the person asked for it (ms). */
	createdAt?: number
	/** How it came in: a link, pasted text or a file. */
	intake?: "url" | "text" | "attachment"
	/** The automatic retry the pipeline is on (1, 2, …) while it tries again. */
	retryAttempt?: number
	/** Readiness once extracted: cook-ready, or worth a look before cooking. */
	readiness?: "extracted" | "needs_review" | "cook_ready"
	/** The backend's platform word: instagram, tiktok, youtube, blog or unknown. */
	platform?: string
	/** The pipeline found the same recipe on the creator's own site. */
	rescued?: boolean
	/** Pending with work queued: "Waiting for a slot" once it has waited a few seconds. */
	queued?: boolean
}

/** One thing review asks the person to look at. */
export interface ImportIssue {
	code: string
	/** One calm sentence. */
	message: string
}

/** One line in review: its text and the extracted line it came from (null for one added). */
export interface DraftLine {
	text: string
	from: number | null
}

/** What the review editor edits, seeded from the extraction. */
export interface ImportDraft {
	title: string
	/** Null when the source gave no serving count; absence is kept on save. */
	servings: number | null
	/** Ingredient lines, quantity first ("2 tbsp olive oil"). */
	ingredients: DraftLine[]
	steps: DraftLine[]
}

/** What someone did, in Activity. A cook with a thumb up is "loved", once. What leaves the list or the
 *  pantry, and ticks, are told only of an agent (a self-hosted Buna), so they can be undone. */
export type ActivityKind =
	| "planned"
	| "swapped"
	| "moved"
	| "cleared"
	| "confirmed"
	| "skipped"
	| "cooked"
	| "loved"
	| "saved"
	| "edited"
	| "deletedRecipe"
	| "filed"
	| "createdCollection"
	| "deletedCollection"
	| "listed"
	| "unlisted"
	| "ticked"
	| "stocked"
	| "unstocked"
	| "setUpKitchen"
	| "changedHousehold"

export interface ActivityDish {
	recipeId?: string
	title: string
	picture?: string
}

export interface ActivityWho {
	/** "someone" is a person the change doesn't name; "app" a connected agent. */
	kind: "member" | "someone" | "buna" | "app"
	name?: string
	userId?: string
	/** Whose logo an app goes by, where Buna knows who it is. */
	mark?: AgentMark
}

/** One thing that happened in the household, as a person would tell it. */
export interface ActivityEvent {
	id: string
	/** When (ms). */
	at: number
	who: ActivityWho
	what: ActivityKind
	/** How many meals, recipes or things; `dishes` and `names` hold the first few. */
	count: number
	dishes: ActivityDish[]
	names: string[]
	/** The collection recipes were put in. */
	collection?: string
	/** Set when every meal was the same one ("dinner"). */
	mealType?: string
	/** The day it was about, when it was one ("2026-12-28"). */
	date?: string
	/** The dish that made room, in a swap. */
	was?: string
	/** Why, in an agent's words. */
	reason?: string
	/** The run Undo takes back, while it can; or that it was taken back. */
	undo?: { runId: string; state: "can" | "done" }
}
