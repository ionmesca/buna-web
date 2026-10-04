// The thread (pure): durable rows from agent/chat:listMessages, overlaid by the turns streaming on
// this page, into the rows Chat draws. The durable rows are the record and win as soon as they land;
// a live turn shows only what the page does not have yet (the bubble just sent, the reply as it
// streams). Session cues follow chat-session-boundary.md and native ChatSessionBoundary.swift, read
// straight off the rows (a web thread rendered from listMessages needs no alignment step).
import { hasLiveContent, isActive, isStreaming, type LiveTurn, workingLabel } from "./machine"
import { type ChangeGroup, type ChatChange, type ChatResult, cardsOf, groupChanges } from "./rules"

type Raw = Record<string, unknown>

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

type Gap = { gap: boolean }

export type ChatRow =
	| { kind: "divider"; key: string }
	| { kind: "memory-marker"; key: string }
	| ({ kind: "user"; key: string; text: string; pending: boolean } & Gap)
	| ({
			kind: "reply"
			key: string
			text: string
			reasoning: string
			streaming: boolean
			interrupted: boolean
	  } & Gap)
	| ({ kind: "working"; key: string; label?: string; queued: boolean } & Gap)
	| ({ kind: "failed"; key: string; message: string; retry?: string } & Gap)
	| ({ kind: "results"; key: string; results: ChatResult[] } & Gap)
	| ({ kind: "changes"; key: string; group: ChangeGroup; undone: boolean; undoing: boolean } & Gap)
	| { kind: "fresh-start"; key: string }

export interface ThreadInput {
	/** null while the first page loads. */
	page: ThreadPage | null
	live: readonly LiveTurn[]
	/** Runs undone or being undone from this page (the backend's own flag also counts). */
	undone: ReadonlySet<string>
	undoing: ReadonlySet<string>
	/** New chat: rows created at or before this instant are filed to History and leave the room. */
	cutAt?: number
	now: number
}

type Speaker = "you" | "buna"
type Item =
	| { from: "durable"; message: ThreadMessage; marked: true }
	| { from: "live-user"; turn: LiveTurn; marked: false }
	| { from: "live-reply"; turn: LiveTurn; marked: false }

/** Durable rows in order, each live turn's missing parts placed after its own question. */
function itemsOf(input: ThreadInput, messages: ThreadMessage[]): Item[] {
	const users = new Set(
		messages.flatMap((m) => (m.role === "user" && m.clientTurnId ? [m.clientTurnId] : [])),
	)
	const replies = new Set(
		messages.flatMap((m) => (m.role === "assistant" && m.runId ? [m.runId] : [])),
	)
	const items: Item[] = messages.map((message) => ({ from: "durable", message, marked: true }))
	for (const turn of [...input.live].sort((a, b) => a.sentAt - b.sentAt)) {
		if (turn.phase === "duplicate") continue
		// The durable reply wins; a turn the durable rows already describe adds nothing.
		const shown =
			!(turn.runId && replies.has(turn.runId)) &&
			(!users.has(turn.clientTurnId) || hasLiveContent(turn))
		const reply = shown ? [{ from: "live-reply" as const, turn, marked: false as const }] : []
		if (users.has(turn.clientTurnId)) {
			const at = items.findIndex(
				(i) => i.from === "durable" && i.message.clientTurnId === turn.clientTurnId,
			)
			items.splice(at + 1, 0, ...reply)
		} else items.push({ from: "live-user", turn, marked: false }, ...reply)
	}
	return items
}

function cardRows(
	key: string,
	cards: { results: ChatResult[]; changes: ChatChange[] },
	runId: string | undefined,
	input: ThreadInput,
): ChatRow[] {
	const rows: ChatRow[] = []
	if (cards.results.length > 0)
		rows.push({ kind: "results", key: `${key}:results`, results: cards.results, gap: false })
	for (const group of groupChanges(cards.changes, runId)) {
		const undone = group.changes.some((c) => c.undone) || input.undone.has(group.runId)
		const undoing = !undone && input.undoing.has(group.runId)
		rows.push({
			kind: "changes",
			key: `${key}:run:${group.runId}:${group.changes[0]?.id}`,
			group,
			undone,
			undoing,
			gap: false,
		})
	}
	return rows
}

/** A durable user row still waiting for its reply. */
function pendingRows(message: ThreadMessage, key: string, hasReply: boolean): ChatRow[] {
	if (hasReply) return []
	if (message.executionState === "running" || message.executionState === "queued")
		return [
			{
				kind: "working",
				key: `${key}:working`,
				queued: message.executionState === "queued",
				gap: false,
			},
		]
	if (message.executionState === "failed")
		return [
			{
				kind: "failed",
				key: `${key}:failed`,
				message: "Buna couldn't finish that.",
				retry: message.content,
				gap: false,
			},
		]
	return []
}

function liveReplyRows(turn: LiveTurn, input: ThreadInput): ChatRow[] {
	const key = `live:${turn.clientTurnId}`
	const rows: ChatRow[] = []
	const streaming = isStreaming(turn)
	if (turn.text || turn.reasoning)
		rows.push({
			kind: "reply",
			key: `${key}:reply`,
			text: turn.text,
			reasoning: turn.reasoning,
			streaming,
			interrupted: turn.phase === "stopped",
			gap: false,
		})
	else if (isActive(turn)) {
		const label = workingLabel(turn.tool)
		rows.push({
			kind: "working",
			key: `${key}:working`,
			queued: turn.phase === "queued",
			gap: false,
			...(label ? { label } : {}),
		})
	}
	rows.push(...cardRows(key, { results: turn.results, changes: turn.changes }, turn.runId, input))
	if (turn.phase === "failed" && turn.failure)
		rows.push({
			kind: "failed",
			key: `${key}:failed`,
			message: turn.failure.message,
			gap: false,
			...(turn.failure.admitted ? {} : { retry: turn.message }),
		})
	return rows
}

function rowsOfItem(
	item: Item,
	input: ThreadInput,
	replies: ReadonlySet<string>,
	live: ReadonlySet<string>,
): ChatRow[] {
	if (item.from === "live-user")
		return [
			{
				kind: "user",
				key: `live:${item.turn.clientTurnId}`,
				text: item.turn.message,
				pending: true,
				gap: false,
			},
		]
	if (item.from === "live-reply") return liveReplyRows(item.turn, input)
	const { message } = item
	const key = message.id ?? `${message.role}:${message.createdAt}`
	if (message.role === "user") {
		const answered =
			(message.runId !== undefined && replies.has(message.runId)) ||
			live.has(message.clientTurnId ?? "")
		return [
			{ kind: "user", key, text: message.content, pending: false, gap: false },
			...pendingRows(message, key, answered),
		]
	}
	const rows: ChatRow[] = []
	if (message.content || message.reasoning)
		rows.push({
			kind: "reply",
			key,
			text: message.content,
			reasoning: message.reasoning ?? "",
			streaming: false,
			interrupted: message.replyComplete === false,
			gap: false,
		})
	return [...rows, ...cardRows(key, cardsOf(message), message.runId, input)]
}

const speakerOf = (row: ChatRow): Speaker | null =>
	row.kind === "user" ? "you" : "gap" in row ? "buna" : null

/** Marks the first row of each new speaker, which takes the wider turn gap. */
function withGaps(rows: ChatRow[]): ChatRow[] {
	let previous: Speaker | null = null
	return rows.map((row) => {
		const speaker = speakerOf(row)
		if (!speaker) return row
		const gap = previous !== null && previous !== speaker
		previous = speaker
		return gap ? { ...row, gap } : row
	})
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

/** Everything the thread draws, in order. Empty when there is nothing to show (the room's empty state). */
export function threadRows(input: ThreadInput): ChatRow[] {
	if (!input.page) return []
	const cut = input.cutAt
	const messages = input.page.messages.filter((m) => cut === undefined || m.createdAt > cut)
	const items = itemsOf(input, messages)
	const replies = new Set(
		messages.flatMap((m) => (m.role === "assistant" && m.runId ? [m.runId] : [])),
	)
	const live = new Set(items.flatMap((i) => (i.from === "live-reply" ? [i.turn.clientTurnId] : [])))
	const cues = sessionCues(
		items.map((i) => (i.marked ? i.message : null)),
		input.page,
		input.now,
	)
	const rows: ChatRow[] = []
	items.forEach((item, index) => {
		if (cues.dividers.has(index)) rows.push({ kind: "divider", key: `divider:${index}` })
		if (cues.fadeIndex === index) rows.push({ kind: "memory-marker", key: "memory-marker" })
		rows.push(...rowsOfItem(item, input, replies, live))
	})
	if (cues.freshStart && rows.length > 0) rows.push({ kind: "fresh-start", key: "fresh-start" })
	return withGaps(rows)
}
