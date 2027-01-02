// One page of the saved thread, as the pure rules need it, and what was never said though it is saved.

/** Where in Cook a question was asked (structurally the backend's ChatAbout). */
export interface AskedFrom {
	recipeId: string
	step?: number
	ingredient?: number
	servings?: number
	units?: "metric" | "us"
}

/** As a saved row keeps it: with the recipe's title then, and the step as Cook counts it. */
export interface AskedAt extends AskedFrom {
	title?: string
	place?: string
}

type Raw = Record<string, unknown>

/** A photo on a saved user row (structurally the edge schema's output). */
export interface SavedPhotoRow {
	index: number
	contentType: string
	byteSize: number
	displayName?: string | undefined
	previewPath?: string | undefined
}

/** One listMessages row, as the pure rules need it (structurally the edge schema's output). */
export interface ThreadMessage {
	id?: string
	role: "user" | "assistant"
	content: string
	reasoning?: string
	appliedActions: Raw[]
	results: Raw[]
	runId?: string
	clientTurnId?: string
	/** The photo a person's turn carried (one per turn), as saved. */
	attachments?: SavedPhotoRow[]
	/** Where in Cook the person asked. */
	about?: AskedAt
	executionState?: "queued" | "running" | "settled" | "failed"
	replyComplete?: boolean
	createdAt: number
	sessionId?: string | null
	/** The first of its sitting. */
	startsSession?: boolean
}

export interface ThreadPage {
	messages: ThreadMessage[]
	sessionContext: {
		currentSessionId: string | null
		sessionExpiresAt: number | null
	}
}

/** What the backend writes as the person's turn when they skip the first steps (agent/onboarding.ts). */
const SKIPPED = "skipped quick setup"

/** Without the exchange that skipping leaves behind: nobody said it, and the Plan asks for the first dinner itself.
 *  A newcomer who opens Chat finds out what Buna can do instead. History still has it. */
export function asSaid(messages: readonly ThreadMessage[]): ThreadMessage[] {
	const skips = new Set(
		messages.flatMap((m) =>
			m.role === "user" && m.content === SKIPPED && m.runId?.startsWith("onboarding_")
				? [m.runId]
				: [],
		),
	)
	return messages.filter((m) => !(m.runId && skips.has(m.runId)))
}
