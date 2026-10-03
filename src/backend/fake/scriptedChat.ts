// The scripted chat transport (ADR 0004, 0010): plays a recorded turn through the real stream
// parser, so tests, stories and the no-backend demo exercise the same code as a live turn and
// never spend on a model. A script maps each request to SSE text (a golden fixture, or `sseTurn`).
import {
	type ChatEvent,
	type ChatTransport,
	type ChatTurnRequest,
	createChatStreamParser,
} from "../chat-stream"

export type ChatScript = (request: ChatTurnRequest) => string

/** Builds SSE text for a simple turn: the run, the reply text in pieces, then finish. */
export function sseTurn(runId: string, clientTurnId: string, ...pieces: string[]): string {
	const parts = [
		{ type: "start" },
		{ type: "data-turn", data: { runId, clientTurnId }, transient: true },
		...pieces.map((delta) => ({ type: "text-delta", id: "t0", delta })),
		{ type: "finish" },
	]
	return `${parts.map((part) => `data: ${JSON.stringify(part)}\n\n`).join("")}data: [DONE]\n\n`
}

export function createScriptedChat(script: ChatScript): ChatTransport & {
	sent: ChatTurnRequest[]
} {
	const sent: ChatTurnRequest[] = []
	return {
		sent,
		async send(request, { onEvent, signal }) {
			if (signal?.aborted) return { status: "aborted", sent: false }
			sent.push(request)
			let finished = false
			let error: Extract<ChatEvent, { type: "error" }> | undefined
			const parser = createChatStreamParser((event) => {
				if (event.type === "finish") finished = true
				if (event.type === "error") error = event
				onEvent(event)
			})
			parser.push(script(request))
			parser.end()
			if (error)
				return {
					status: "failed",
					code: error.code ?? "agent_error",
					message: error.message,
					outcome: "rejected",
				}
			return finished
				? { status: "finished" }
				: { status: "failed", code: "connection_lost", message: "", outcome: "unknown" }
		},
	}
}
