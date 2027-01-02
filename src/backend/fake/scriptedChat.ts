// The scripted chat transport (ADR 0004, 0010): plays a recorded turn through the real stream
// parser, so tests, stories and the no-backend demo exercise the same code as a live turn and
// never spend on a model. A script maps each request to SSE text (a golden fixture, or `sseTurn`).
import type { ChatPhotos } from "../chat-photos"
import {
	type ChatTransport,
	type ChatTurnRequest,
	createChatStreamParser,
	turnTracker,
} from "../chat-stream"

/** A turn played at a model's pace: `landed` runs once it has played to its end, `stopped` when it was cut short. */
interface PlayedTurn {
	wire: string
	landed(): void
	stopped(): void
}

/** The turn's SSE text. */
export type ChatScript = (request: ChatTurnRequest) => string | PlayedTurn

/** The wait before a part, at about a model's pace: the first words take a moment. */
const paceOf = (part: string) => (part.includes('"data-turn"') ? 700 : 60)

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

export function createScriptedChat(
	script: ChatScript,
	options: { photos?: ChatPhotos; paced?: boolean } = {},
): ChatTransport & {
	sent: ChatTurnRequest[]
} {
	const sent: ChatTurnRequest[] = []
	return {
		sent,
		...(options.photos ? { photos: options.photos } : {}),
		async send(request, { onEvent, signal }) {
			if (signal?.aborted) return { status: "aborted", sent: false }
			sent.push(request)
			const turn = turnTracker()
			const parser = createChatStreamParser((event) => {
				turn.observe(event)
				onEvent(event)
			})
			const played = script(request)
			const [wire, drafted] = typeof played === "string" ? [played] : [played.wire, played]
			for (const part of options.paced ? wire.split(/(?<=\n\n)/) : [wire]) {
				parser.push(part)
				if (options.paced) await new Promise((resolve) => setTimeout(resolve, paceOf(part)))
				if (signal?.aborted) {
					drafted?.stopped()
					return { status: "aborted", sent: true }
				}
			}
			parser.end()
			drafted?.landed()
			return turn.end()
		},
	}
}
