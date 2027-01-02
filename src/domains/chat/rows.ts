// The thread (pure): durable rows from agent/chat:listMessages, overlaid by the turns streaming on
// this page, into the rows Chat draws. The durable rows are the record and win as soon as they land;
// a live turn shows only what the page does not have yet (the bubble, the reply as it streams).
// Session cues are read straight off the rows (timeline.ts).
import { type AskedAt, askedAt, type ChatAbout, whereAsked } from "./about"
import { hasLiveContent, isStreaming, type LiveTurn, workingLabel } from "./machine"
import { photoOf, type TurnPhoto } from "./photo"
import { type ChangeGroup, type ChatChange, type ChatResult, cardsOf, groupChanges } from "./rules"
import { sessionCues, type ThreadMessage, type ThreadPage } from "./timeline"

export type { ThreadMessage, ThreadPage }

/** The air above a row (native AgentThreadView): the next piece of one reply, the same speaker again
 *  (or a row beside a session cue, which already parts them), or a change of speaker. */
export type Above = "part" | "row" | "turn"

type Bare =
	| { kind: "divider"; key: string }
	| { kind: "memory-marker"; key: string }
	| {
			kind: "user"
			key: string
			text: string
			/** Sent from this page and not saved yet. */
			pending: boolean
			/** Waiting for the reply before it. */
			queued: boolean
			photo?: TurnPhoto
			/** What was being cooked when it was asked, where the row does not stand there itself. */
			where?: string
	  }
	| {
			kind: "reply"
			key: string
			text: string
			reasoning: string
			streaming: boolean
			interrupted: boolean
			/** Only the words written so far: the checked reply is still to come. */
			draft?: true
	  }
	| { kind: "working"; key: string; label?: string }
	| {
			kind: "failed"
			key: string
			message: string
			/** The words to send again, when nothing ran. */
			retry?: string
			/** The live turn to drop on retry, and to resend under the same id when `resend`. */
			turnId?: string
			resend?: boolean
			/** The turn carried the staged photo: it goes again with it. */
			photo?: boolean
			/** Where in Cook it was asked: it goes again from there. */
			about?: AskedAt
	  }
	| { kind: "results"; key: string; results: ChatResult[] }
	| { kind: "changes"; key: string; group: ChangeGroup; undone: boolean; undoing: boolean }
	| { kind: "fresh-start"; key: string }

export type ChatRow = Bare & { above: Above }

export interface ThreadInput {
	/** null while the first page loads. */
	page: ThreadPage | null
	live: readonly LiveTurn[]
	/** Runs undone or being undone from this page (the backend's own flag also counts). */
	undone: ReadonlySet<string>
	undoing: ReadonlySet<string>
	/** New chat: rows created at or before this instant are filed to History and leave the room. */
	cutAt?: number
	/** In Cook: only what was asked and answered there. */
	at?: ChatAbout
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
): Bare[] {
	const rows: Bare[] = cards.results.length
		? [{ kind: "results", key: `${key}:results`, results: cards.results }]
		: []
	groupChanges(cards.changes, runId).forEach((group, index) => {
		const undone = group.changes.some((c) => c.undone) || input.undone.has(group.runId)
		const undoing = !undone && input.undoing.has(group.runId)
		rows.push({
			kind: "changes",
			key: `${key}:run:${group.runId}:${index}`,
			group,
			undone,
			undoing,
		})
	})
	return rows
}

/** A saved question still waiting for its reply. */
function pendingRows(message: ThreadMessage, key: string, hasReply: boolean): Bare[] {
	if (hasReply) return []
	if (message.executionState === "running") return [{ kind: "working", key: `${key}:working` }]
	if (message.executionState === "failed")
		return [
			{
				kind: "failed",
				key: `${key}:failed`,
				message: "Buna couldn't finish that.",
				// The words alone would ask something else than the photo did.
				...(message.attachments?.length
					? {}
					: {
							retry: message.content,
							...(message.about ? { about: message.about } : {}),
						}),
			},
		]
	return []
}

/**
 * Keys survive the handover from the live turn to the durable rows (a question by its
 * clientTurnId, a reply and its cards by their run and place), so nothing remounts or enters twice.
 */
const turnKey = (clientTurnId: string) => `turn:${clientTurnId}`
const replyKey = (runId: string | undefined, own: string) => (runId ? `run:${runId}` : own)

function liveReplyRows(turn: LiveTurn, input: ThreadInput): Bare[] {
	const key = replyKey(turn.runId, `${turnKey(turn.clientTurnId)}:live`)
	const rows: Bare[] = []
	const streaming = isStreaming(turn)
	if (turn.text || turn.draft || turn.reasoning)
		rows.push({
			kind: "reply",
			key: `${key}:reply`,
			text: turn.text || (turn.draft?.text ?? ""),
			reasoning: turn.reasoning,
			streaming,
			interrupted: turn.phase === "stopped",
			...(turn.text ? {} : { draft: true }),
		})
	else if (streaming) {
		const label = workingLabel(turn.tool)
		// By its question, not its run: the run is named a moment later and the line must not restart.
		rows.push({
			kind: "working",
			key: `${turnKey(turn.clientTurnId)}:working`,
			...(label ? { label } : {}),
		})
	}
	rows.push(...cardRows(key, { results: turn.results, changes: turn.changes }, turn.runId, input))
	if (turn.phase === "failed" && turn.failure)
		rows.push({
			kind: "failed",
			key: `${key}:failed`,
			message: turn.failure.message,
			...(turn.failure.admitted || (turn.failure.stale && turn.photo)
				? {}
				: {
						retry: turn.message,
						turnId: turn.clientTurnId,
						// A photo turn always goes again as the same request, with the same photo.
						...(turn.failure.uncertain || turn.photo ? { resend: true } : {}),
						...(turn.photo ? { photo: true } : {}),
						...(turn.about ? { about: turn.about } : {}),
					}),
		})
	return rows
}

function rowsOfItem(
	item: Item,
	input: ThreadInput,
	replies: ReadonlySet<string>,
	live: ReadonlySet<string>,
): Bare[] {
	if (item.from === "live-user")
		return [
			{
				kind: "user",
				key: turnKey(item.turn.clientTurnId),
				text: item.turn.message,
				pending: true,
				queued: item.turn.phase === "queued",
				...(item.turn.photo ? { photo: item.turn.photo } : {}),
			},
		]
	if (item.from === "live-reply") return liveReplyRows(item.turn, input)
	const { message } = item
	const own = message.id ?? `${message.role}:${message.createdAt}`
	if (message.role === "user") {
		const key = message.clientTurnId ? turnKey(message.clientTurnId) : own
		const answered =
			(message.runId !== undefined && replies.has(message.runId)) ||
			live.has(message.clientTurnId ?? "")
		const photo = photoOf(
			message,
			input.live.find((t) => t.clientTurnId === message.clientTurnId)?.photo,
		)
		const where = input.at ? undefined : whereAsked(message.about)
		return [
			{
				kind: "user",
				key,
				text: message.content,
				pending: false,
				queued: message.executionState === "queued" && !answered,
				...(photo ? { photo } : {}),
				...(where ? { where } : {}),
			},
			...pendingRows(message, key, answered),
		]
	}
	const key = replyKey(message.runId, own)
	const rows: Bare[] = []
	if (message.content || message.reasoning)
		rows.push({
			kind: "reply",
			key: `${key}:reply`,
			text: message.content,
			reasoning: message.reasoning ?? "",
			streaming: false,
			interrupted: message.replyComplete === false,
		})
	return [...rows, ...cardRows(key, cardsOf(message), message.runId, input)]
}

const CUES: ReadonlySet<Bare["kind"]> = new Set(["divider", "memory-marker", "fresh-start"])
const speakerOf = (row: Bare): Speaker | null =>
	row.kind === "user" ? "you" : CUES.has(row.kind) ? null : "buna"

/** Gives each row its air. `starts`: the rows that open a message rather than carry one on. */
function placed(rows: Bare[], starts: ReadonlySet<Bare>): ChatRow[] {
	let previous: Speaker | null = null
	return rows.map((row) => {
		const speaker = speakerOf(row)
		const turned = speaker !== null && previous !== null && previous !== speaker
		const carriesOn = speaker !== null && previous === speaker && !starts.has(row)
		previous = speaker
		return { ...row, above: turned ? "turn" : carriesOn ? "part" : "row" }
	})
}

/** Everything the thread draws, in order. Empty when there is nothing to show (the room's empty state). */
export function threadRows(given: ThreadInput): ChatRow[] {
	const input = given.at ? askedAt(given, given.at) : given
	const { page, at, now, cutAt: cut } = input
	if (!page) return []
	const messages = page.messages.filter((m) => cut === undefined || m.createdAt > cut)
	const items = itemsOf(input, messages)
	const replies = new Set(
		messages.flatMap((m) => (m.role === "assistant" && m.runId ? [m.runId] : [])),
	)
	const live = new Set(items.flatMap((i) => (i.from === "live-reply" ? [i.turn.clientTurnId] : [])))
	// A few questions about one step are no thread: nothing to say about sittings there.
	const cues = sessionCues(at ? [] : items.map((i) => (i.marked ? i.message : null)), page, now)
	const [rows, starts]: [Bare[], Set<Bare>] = [[], new Set()]
	items.forEach((item, index) => {
		if (cues.dividers.has(index)) rows.push({ kind: "divider", key: `divider:${index}` })
		if (cues.fadeIndex === index) rows.push({ kind: "memory-marker", key: "memory-marker" })
		const own = rowsOfItem(item, input, replies, live)
		if (own[0]) starts.add(own[0])
		rows.push(...own)
	})
	if (cues.freshStart && rows.length > 0) rows.push({ kind: "fresh-start", key: "fresh-start" })
	return placed(rows, starts)
}
