// A typed turn while it streams (pure; no React, no backend). The stream's events fold into one
// LiveTurn; the thread shows it until the durable rows from agent/chat:listMessages catch up, which
// then win (rows.ts). Mirrors native AgentSessionViewModel's stream reduction: text and reasoning
// accrete, changes and results arrive as cards, a refusal before admission changed nothing, and a
// failure after admission may have changed things (the durable rows will say). A draft shows the reply
// while it is written; the checked text takes its place.

import type { TurnPhoto } from "./photo"
import { type ChatChange, type ChatResult, changeFromWire, resultFromWire } from "./rules"
import type { AskedFrom } from "./timeline"

type Raw = Record<string, unknown>

/** The stream events a turn reacts to (structurally the backend's ChatEvent). */
export type TurnEvent =
	| { type: "start" | "finish" | "done" }
	| { type: "turn" | "queued" | "duplicate"; runId: string; clientTurnId: string }
	| { type: "admission-error"; code: string; recovery?: string; clientTurnId?: string }
	| { type: "text" | "reasoning"; id: string; delta: string }
	| { type: "draft"; step: number; delta: string }
	| { type: "tool"; state: "input" | "output"; toolCallId: string; toolName?: string }
	| { type: "change"; change: Raw }
	| { type: "result"; result: Raw }
	| { type: "planning" | "lifecycle"; data: Raw }
	| { type: "error"; message: string; code?: string }

/** How the transport said the turn ended (structurally the backend's ChatTurnEnd). */
export type TurnEnd =
	| { status: "finished" }
	| {
			status: "failed"
			code: string
			message: string
			outcome: "not_sent" | "rejected" | "unknown"
	  }
	| { status: "aborted"; sent: boolean }

export type TurnPhase =
	| "sending"
	| "running"
	| "queued"
	| "duplicate"
	| "finished"
	| "failed"
	| "stopped"

export interface LiveTurn {
	clientTurnId: string
	message: string
	/** The photo sent with the words, shown from this page until the saved row names its own. */
	photo?: TurnPhoto
	/** Where in Cook it was asked. */
	about?: AskedFrom
	sentAt: number
	runId?: string
	phase: TurnPhase
	/** The checked reply; once it is here the draft is gone. */
	text: string
	/** The reply as it is being written: the words of the model's latest step. */
	draft?: { step: number; text: string }
	reasoning: string
	/** The tool working right now, for the working line. */
	tool?: string
	changes: ChatChange[]
	results: ChatResult[]
	/**
	 * Why it failed. `admitted` false means the backend never ran it: nothing changed. `uncertain`
	 * means the line dropped before the backend said either way, so a retry resends the same turn id
	 * and the backend's idempotency answers instead of running it twice. `stale`: its photo can't
	 * be sent again; the person chooses it again (the strip says so), so there is no Retry.
	 */
	failure?: {
		code: string
		message: string
		admitted: boolean
		uncertain?: boolean
		stale?: boolean
	}
	lastTextId?: string
}

const ADMISSION_COPY: Record<string, string> = {
	attachment_expired: "That photo is no longer ready. Remove it, then choose it again.",
	attachment_fingerprint_conflict: "Couldn't send that photo. Choose it again.",
}

const RUNNING: ReadonlySet<TurnPhase> = new Set(["sending", "running", "queued"])

/** Still waiting on Buna: streaming now, or queued behind another turn. */
export const isActive = (turn: LiveTurn) => RUNNING.has(turn.phase)

/** Streaming on this page now: the turn Stop lets go of (a queued turn has no Stop). */
export const isStreaming = (turn: LiveTurn) => turn.phase === "sending" || turn.phase === "running"

/** Whether the live turn shows anything the durable rows cannot yet. */
export const hasLiveContent = (turn: LiveTurn) =>
	isStreaming(turn) ||
	turn.draft !== undefined ||
	turn.text.length > 0 ||
	turn.reasoning.length > 0 ||
	turn.changes.length > 0 ||
	turn.results.length > 0 ||
	turn.failure !== undefined

const admitted = (turn: LiveTurn) =>
	turn.runId !== undefined ||
	turn.draft !== undefined ||
	turn.text.length > 0 ||
	turn.reasoning.length > 0 ||
	turn.changes.length > 0 ||
	turn.results.length > 0

export function startTurn(
	turn: Pick<LiveTurn, "message" | "clientTurnId" | "photo" | "about">,
	now: number,
): LiveTurn {
	return {
		...turn,
		sentAt: now,
		phase: "sending",
		text: "",
		reasoning: "",
		changes: [],
		results: [],
	}
}

/** Separate a new text block from the previous one, so two blocks never run together. */
function appendText(turn: LiveTurn, id: string, delta: string): LiveTurn {
	const joint =
		turn.lastTextId !== undefined && turn.lastTextId !== id && turn.text && !/\s$/.test(turn.text)
			? "\n\n"
			: ""
	const { draft: _draft, ...rest } = turn
	return { ...rest, text: turn.text + joint + delta, lastTextId: id }
}

/** Words of one step add up; a new step (after a tool) starts the reply over. */
function appendDraft(turn: LiveTurn, step: number, delta: string): LiveTurn {
	if (turn.text) return turn
	const before = turn.draft?.step === step ? turn.draft.text : ""
	return { ...turn, draft: { step, text: before + delta } }
}

function upsertResult(results: ChatResult[], raw: Raw): ChatResult[] {
	const result = resultFromWire(raw)
	if (!result) return results
	const at = results.findIndex((r) => r.id === result.id)
	if (at < 0) return [...results, result]
	return results.map((r, i) => (i === at ? result : r))
}

export function applyEvent(turn: LiveTurn, event: TurnEvent): LiveTurn {
	if (turn.phase === "stopped") return turn
	switch (event.type) {
		case "turn":
			return { ...turn, runId: event.runId, phase: "running" }
		case "queued":
			return { ...turn, runId: event.runId, phase: "queued" }
		case "duplicate":
			return { ...turn, runId: event.runId, phase: "duplicate" }
		case "text": {
			const next = appendText(turn, event.id, event.delta)
			return turn.phase === "queued" ? { ...next, phase: "running" } : next
		}
		case "draft":
			return appendDraft(turn, event.step, event.delta)
		case "reasoning":
			return { ...turn, reasoning: turn.reasoning + event.delta }
		case "tool": {
			const { tool: _tool, ...rest } = turn
			return event.state === "input" && event.toolName ? { ...turn, tool: event.toolName } : rest
		}
		case "change": {
			const change = changeFromWire(event.change, turn.runId)
			if (turn.changes.some((c) => c.id === change.id)) return turn
			return { ...turn, changes: [...turn.changes, change] }
		}
		case "result":
			return { ...turn, results: upsertResult(turn.results, event.result) }
		case "admission-error":
			return {
				...turn,
				failure: {
					code: event.code,
					message: ADMISSION_COPY[event.code] ?? "Buna couldn't take that message.",
					admitted: false,
					...(event.code.startsWith("attachment_") ? { stale: true } : {}),
				},
			}
		case "error":
			return {
				...turn,
				failure: {
					code: event.code ?? turn.failure?.code ?? "agent_error",
					message: event.message,
					admitted: admitted(turn),
				},
			}
		default:
			return turn
	}
}

/**
 * A turn let go before its request left (Stop pressed, or the run cancelled, while the page waited
 * for its session): it never reached Buna, so it says so and offers Retry, never nothing.
 */
const notSent = (turn: LiveTurn): LiveTurn => ({
	...turn,
	phase: "failed",
	failure: { code: "not_sent", message: "Not sent", admitted: false },
})

/** A photo turn whose photo never went up: nothing reached Buna. */
export function photoNotSent(
	turn: LiveTurn,
	failure: { code: string; message: string; uncertain: boolean; stale: boolean },
): LiveTurn {
	const { tool: _tool, ...rest } = turn
	const { code, message, uncertain, stale } = failure
	return {
		...rest,
		phase: "failed",
		failure: {
			code,
			message,
			admitted: false,
			...(uncertain ? { uncertain } : {}),
			...(stale ? { stale } : {}),
		},
	}
}

/** The transport's last word on the turn. */
export function endTurn(turn: LiveTurn, end: TurnEnd): LiveTurn {
	const { tool: _tool, ...rest } = turn
	const neverLeft = end.status === "aborted" && !end.sent
	if (turn.phase === "stopped") return neverLeft ? notSent(rest) : rest
	if (end.status === "aborted") return neverLeft ? notSent(rest) : { ...rest, phase: "stopped" }
	if (end.status === "failed") {
		const unknown = end.outcome === "unknown"
		const failure = turn.failure ?? {
			code: end.code,
			message: end.message,
			admitted: unknown && admitted(turn),
		}
		// The transport's word on whether the message landed wins, even over a failure the stream
		// already raised (a malformed stream): unknown before admission was readable means it may
		// have run, so Retry resends under the same turn id. A refusal ends "rejected".
		const uncertain = unknown && !admitted(turn)
		return { ...rest, phase: "failed", failure: uncertain ? { ...failure, uncertain } : failure }
	}
	if (turn.failure) return { ...rest, phase: "failed" }
	// A queued turn's stream closes at once; the backend runs it later and the rows will say.
	return turn.phase === "duplicate" || turn.phase === "queued"
		? rest
		: { ...rest, phase: "finished" }
}

/** Stop pressed: the stream is let go; whatever the backend kept arrives in the durable rows. */
export function stopTurn(turn: LiveTurn): LiveTurn {
	const { tool: _tool, ...rest } = turn
	return isStreaming(turn) ? { ...rest, phase: "stopped" } : turn
}

const WORKING: Array<[RegExp, string]> = [
	[/pantry|staple/i, "Checking the pantry"],
	[/shopping|list|grocer/i, "Checking the list"],
	[/plan|meal|slot|calendar|swap/i, "Looking at the plan"],
	[/recipe|search|catalog|import/i, "Looking through recipes"],
	[/context|memory|remember/i, "Taking a note"],
]

/** A present-tense line for the tool at work; undefined before any tool runs. */
export function workingLabel(tool: string | undefined): string | undefined {
	if (!tool) return undefined
	return WORKING.find(([pattern]) => pattern.test(tool))?.[1] ?? "Working on it"
}
