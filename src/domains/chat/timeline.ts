// Where a thread's sittings begin and what Buna still remembers (pure; chat-session-boundary.md,
// native ChatSessionBoundary.swift), read straight off listMessages' session attribution.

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
