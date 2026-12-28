// The Library's words as data (CONTEXT.md › Library). Pure types: readers in reads.ts fill them
// from the backend's rows; screens and rules read only these.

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

/** One line of the Library's Activity list (native ActivityItem). */
export interface ActivityItem {
	id: string
	/** Who did it, as the feed names them. */
	actor: string
	/** What changed, in plain words. */
	summary: string
	entityType?: string
	entityId?: string
	/** When (ms). */
	createdAt: number
	/** Why, when the change came with one (an agent's reason). */
	reason?: string
	/** The change run that made it; Restore undoes this run when it is known. */
	runId?: string
	/** A deleted collection the backend says can still come back. */
	canRestore: boolean
	/** Set on a change the person's own agent made (a self-hosted Buna), wherever it made it. */
	undo?: "can" | "done" | "gone"
}
