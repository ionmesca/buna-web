// Where a thread's sittings begin and what Buna still remembers (pure; chat-session-boundary.md,
// native ChatSessionBoundary.swift), read straight off listMessages' session attribution.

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
	startsSession: boolean
	inModelContext: boolean
}

export interface ThreadPage {
	messages: ThreadMessage[]
	sessionContext: {
		currentSessionId: string | null
		sessionExpiresAt: number | null
		replay: { carryoverMessages: number }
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

interface Cues {
	dividers: Set<number>
	fadeIndex?: number
	freshStart: boolean
}

/** The three session cues for the items shown, against this device's clock (chat-session-boundary.md). */
export function sessionCues(
	marks: ReadonlyArray<ThreadMessage | null>,
	page: ThreadPage,
	now: number,
): Cues {
	const ctx = page.sessionContext
	const expired = ctx.sessionExpiresAt !== null && now >= ctx.sessionExpiresAt
	const dividers = new Set(marks.flatMap((m, i) => (i > 0 && m?.startsSession ? [i] : [])))
	let remembered: number[]
	if (!expired) remembered = marks.flatMap((m, i) => (m?.inModelContext ? [i] : []))
	else if (!ctx.currentSessionId) remembered = []
	else
		remembered = marks
			.flatMap((m, i) => (m && m.sessionId === ctx.currentSessionId ? [i] : []))
			.slice(-Math.max(ctx.replay.carryoverMessages, 0) || marks.length)
	const first = remembered.length > 0 ? Math.min(...remembered) : undefined
	const cues: Cues = { dividers, freshStart: expired && marks.length > 0 && marks.at(-1) !== null }
	if (first !== undefined && first > 0 && marks.slice(0, first).some((m) => m !== null))
		cues.fadeIndex = first
	return cues
}
