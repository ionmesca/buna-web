// One turn on the wire (framework-free): streams it into the store, resolving the send once the
// backend took the turn, or at the end when it never did. What the page tells a caller about a
// send (SendAnswer) is read off the turn and the transport's last word.
import { type ChatTransport, type ChatTurnEnd, type ChatTurnRequest, ERROR_COPY } from "@/backend"
import { noteChanged } from "@/lib/just-changed"
import { applyEvent, endTurn, type LiveTurn } from "./machine"
import { changedKeys, changeFromWire } from "./rules"

/** What `send` resolves with once the backend took the turn, or refused it. */
export type SendAnswer =
	| { admitted: true; runId: string; queued: boolean; duplicate: boolean }
	| { admitted: false; code: string; message: string; outcome: "not_sent" | "rejected" | "unknown" }

export const answerOf = (turn: LiveTurn): SendAnswer | undefined => {
	if (
		turn.runId &&
		(turn.phase === "running" || turn.phase === "queued" || turn.phase === "duplicate")
	)
		return {
			admitted: true,
			runId: turn.runId,
			queued: turn.phase === "queued",
			duplicate: turn.phase === "duplicate",
		}
	return undefined
}

export function refusal(turn: LiveTurn, end: ChatTurnEnd): SendAnswer {
	if (end.status === "failed") {
		const message = turn.failure?.message ?? end.message
		return { admitted: false, code: turn.failure?.code ?? end.code, message, outcome: end.outcome }
	}
	if (end.status === "aborted")
		return {
			admitted: false,
			code: "cancelled",
			message: "Nothing was sent.",
			outcome: end.sent ? "unknown" : "not_sent",
		}
	if (!turn.failure)
		return { admitted: true, runId: turn.runId ?? "", queued: false, duplicate: false }
	const { code, message, admitted } = turn.failure
	return { admitted: false, code, message, outcome: admitted ? "unknown" : "rejected" }
}

export const NOT_SENT: SendAnswer = {
	admitted: false,
	code: "cancelled",
	message: "Nothing was sent.",
	outcome: "not_sent",
}

/** A turn dropped while it streamed (Chat moved to someone else): its send answers, quietly. */
export const dropped = (end: ChatTurnEnd): SendAnswer => ({
	admitted: false,
	code: "cancelled",
	message: "Nothing was sent.",
	outcome: end.status === "aborted" && !end.sent ? "not_sent" : "unknown",
})

export const LOST: ChatTurnEnd = {
	status: "failed",
	code: "connection_lost",
	message: ERROR_COPY.unknown,
	outcome: "unknown",
}

export interface TurnHooks {
	change(edit: (turn: LiveTurn) => LiveTurn): void
	current(): LiveTurn | undefined
	closed(): void
}

/** Streams one turn into the store; resolves at admission, or at the end when never admitted. */
export function streamTurn(
	transport: ChatTransport,
	request: ChatTurnRequest,
	signal: AbortSignal,
	hooks: TurnHooks,
): Promise<SendAnswer> {
	return new Promise<SendAnswer>((resolve) => {
		let answered = false
		const answer = (value: SendAnswer) => {
			if (answered) return
			answered = true
			resolve(value)
		}
		transport
			.send(request, {
				signal,
				onEvent(event) {
					if (event.type === "change") noteChanged(changedKeys(changeFromWire(event.change)))
					hooks.change((turn) => applyEvent(turn, event))
					const turn = hooks.current()
					const admitted = turn && answerOf(turn)
					if (admitted) answer(admitted)
				},
			})
			.catch(() => LOST)
			.then((end) => {
				hooks.closed()
				const before = hooks.current()
				hooks.change((turn) => endTurn(turn, end))
				answer(before ? refusal(before, end) : dropped(end))
			})
	})
}
