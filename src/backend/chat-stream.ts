// The chat transport seam (ADR 0004; plan 1.9). A turn is one POST to `{site}/agent/chat/stream` with the
// bearer token and a ChatTurnRequest with `drafts`; the answer is the AI SDK UI message stream (server-sent
// events). `drafts` asks for the reply's words as they are written (`data-draft`); the checked reply follows
// as text and replaces them. The parser turns parts into ChatEvents, skips types it does not know and fails
// the turn after three malformed parts. `clientTurnId` is the backend's idempotency key, so a turn whose
// stream stopped early is `unknown` and safe to resend with the same id (the backend answers `duplicate`).
import type { ChatAbout } from "./chat-about"
import type { ChatPhotos } from "./chat-photos"
import { ERROR_COPY } from "./errors"

type JsonObject = { [key: string]: unknown }

export type ChatEvent =
	| { type: "start" }
	| { type: "turn" | "queued" | "duplicate"; runId: string; clientTurnId: string }
	| { type: "admission-error"; code: string; recovery?: string; clientTurnId?: string }
	| { type: "text" | "reasoning"; id: string; delta: string }
	| { type: "draft"; step: number; delta: string }
	| { type: "tool"; state: "input" | "output"; toolCallId: string; toolName?: string }
	| { type: "change"; change: JsonObject }
	| { type: "result"; result: JsonObject }
	| { type: "planning" | "lifecycle"; data: JsonObject }
	| { type: "error"; message: string; code?: string }
	| { type: "finish" }
	| { type: "done" }

export const MALFORMED_LIMIT = 3
export const MAX_CHAT_MESSAGE = 2000

const MALFORMED = Symbol("malformed")
const isObject = (v: unknown): v is JsonObject =>
	typeof v === "object" && v !== null && !Array.isArray(v)
const str = (v: unknown) => (typeof v === "string" ? v : undefined)

function runPart(
	type: "turn" | "queued" | "duplicate",
	data: unknown,
): ChatEvent | typeof MALFORMED {
	if (!isObject(data) || !str(data.runId) || !str(data.clientTurnId)) return MALFORMED
	return { type, runId: String(data.runId), clientTurnId: String(data.clientTurnId) }
}

function delta(type: "text" | "reasoning", part: JsonObject): ChatEvent | typeof MALFORMED {
	const id = str(part.id)
	const text = str(part.delta)
	return id !== undefined && text !== undefined ? { type, id, delta: text } : MALFORMED
}

function draftPart(data: unknown): ChatEvent | typeof MALFORMED {
	if (!isObject(data) || typeof data.step !== "number") return MALFORMED
	const words = str(data.delta)
	return words === undefined ? MALFORMED : { type: "draft", step: data.step, delta: words }
}

function dataPart(
	type: "change" | "result" | "planning" | "lifecycle",
	data: unknown,
): ChatEvent | typeof MALFORMED {
	if (!isObject(data)) return MALFORMED
	if (type === "change") return { type, change: data }
	if (type === "result") return { type, result: data }
	return { type, data }
}

function admission(data: unknown): ChatEvent | typeof MALFORMED {
	if (!isObject(data) || !str(data.code)) return MALFORMED
	const event: ChatEvent = { type: "admission-error", code: String(data.code) }
	if (str(data.recovery)) event.recovery = String(data.recovery)
	if (str(data.clientTurnId)) event.clientTurnId = String(data.clientTurnId)
	return event
}

/** One SSE `data:` payload to an event; null for part types we skip on purpose. */
function toEvent(part: unknown): ChatEvent | null | typeof MALFORMED {
	if (!isObject(part) || typeof part.type !== "string") return MALFORMED
	switch (part.type) {
		case "start":
		case "finish":
			return { type: part.type }
		case "data-turn":
			return runPart("turn", part.data)
		case "data-queued":
			return runPart("queued", part.data)
		case "data-duplicate":
			return runPart("duplicate", part.data)
		case "data-admission-error":
			return admission(part.data)
		case "text-delta":
			return delta("text", part)
		case "reasoning-delta":
			return delta("reasoning", part)
		case "tool-input-available":
		case "tool-output-available": {
			const toolCallId = str(part.toolCallId)
			if (!toolCallId) return MALFORMED
			const state = part.type === "tool-input-available" ? "input" : "output"
			const toolName = str(part.toolName)
			return toolName
				? { type: "tool", state, toolCallId, toolName }
				: { type: "tool", state, toolCallId }
		}
		case "data-draft":
			return draftPart(part.data)
		case "data-change":
			return dataPart("change", part.data)
		case "data-result":
		case "data-agent-result":
			return dataPart("result", part.data)
		case "data-planning":
			return dataPart("planning", part.data)
		case "data-lifecycle":
			return dataPart("lifecycle", part.data)
		case "error":
			return str(part.errorText) ? { type: "error", message: String(part.errorText) } : MALFORMED
		default:
			return null
	}
}

export interface ChatStreamParser {
	push(chunk: Uint8Array | string): void
	/** Flushes a trailing event that had no blank line after it. */
	end(): void
}

export function createChatStreamParser(onEvent: (event: ChatEvent) => void): ChatStreamParser {
	const decoder = new TextDecoder()
	let buffer = ""
	let malformed = 0
	let failed = false
	const handle = (block: string) => {
		if (failed) return
		const payload = block
			.split("\n")
			.filter((line) => line.startsWith("data:"))
			.map((line) => line.slice(5).replace(/^ /, ""))
			.join("\n")
		if (!payload) return
		if (payload === "[DONE]") return onEvent({ type: "done" })
		let event: ReturnType<typeof toEvent>
		try {
			event = toEvent(JSON.parse(payload))
		} catch {
			event = MALFORMED
		}
		if (event === MALFORMED) {
			malformed += 1
			if (malformed < MALFORMED_LIMIT) return
			failed = true
			return onEvent({ type: "error", code: "malformed_stream", message: ERROR_COPY.generic })
		}
		if (event) onEvent(event)
	}
	const drain = (final: boolean) => {
		const blocks = buffer.replace(/\r\n/g, "\n").split("\n\n")
		buffer = final ? "" : (blocks.pop() ?? "")
		for (const block of blocks) handle(block)
	}
	return {
		push(chunk) {
			buffer += typeof chunk === "string" ? chunk : decoder.decode(chunk, { stream: true })
			drain(false)
		},
		end() {
			buffer += decoder.decode()
			drain(true)
		},
	}
}

export interface ChatTurnRequest {
	message: string
	clientTurnId: string
	attachmentSessionIds?: string[]
	about?: ChatAbout
}

type TurnOutcome = "not_sent" | "rejected" | "unknown"

export type ChatTurnEnd =
	| { status: "finished" }
	| { status: "failed"; code: string; message: string; outcome: TurnOutcome }
	| { status: "aborted"; sent: boolean }

export interface ChatTransport {
	send(
		request: ChatTurnRequest,
		options: { onEvent(event: ChatEvent): void; signal?: AbortSignal },
	): Promise<ChatTurnEnd>
	/** Chat's private photo routes; absent where photos can't be sent (Chat offers none). */
	photos?: ChatPhotos
}

const SIGNED_OUT = "Sign in again to keep chatting."
const TOO_LONG = "Keep it under 2,000 characters."

function failed(code: string, message: string, outcome: TurnOutcome) {
	if (message === ERROR_COPY.generic) globalThis.bunaTrouble?.("said", null, `chat-${code}`)
	return { status: "failed", code, message, outcome } as const
}

/** Events only a running turn sends: its header, or its work (even after an unreadable header). */
const RAN = new Set<ChatEvent["type"]>([
	"turn",
	"queued",
	"duplicate",
	"text",
	"draft",
	"reasoning",
	"tool",
	"change",
	"result",
	"planning",
	"lifecycle",
])

/**
 * How a turn ended, from its events. A refusal before the turn ran (an admission error, or an error
 * part before any sign of work) changed nothing: `rejected`. Anything that goes wrong once the turn
 * ran, or a stream we could not read, may follow changes: `unknown`.
 */
export function turnTracker() {
	let admitted = false
	let finished = false
	let refusal: { code: string; message?: string } | undefined
	let failure: { code: string; message: string } | undefined
	return {
		observe(event: ChatEvent) {
			if (RAN.has(event.type)) admitted = true
			else if (event.type === "finish") finished = true
			else if (event.type === "admission-error") refusal = { code: event.code }
			else if (event.type === "error") {
				const code = event.code ?? refusal?.code ?? "agent_error"
				if (admitted || event.code === "malformed_stream")
					failure = { code, message: event.message }
				else refusal = { code, message: event.message }
			}
		},
		end(): ChatTurnEnd {
			if (failure) return failed(failure.code, failure.message, "unknown")
			if (refusal) return failed(refusal.code, refusal.message ?? ERROR_COPY.generic, "rejected")
			return finished
				? { status: "finished" }
				: failed("connection_lost", ERROR_COPY.unknown, "unknown")
		},
	}
}

/** Reads a streamed answer to its end, tracking how the turn finished. */
async function readTurn(
	body: ReadableStream<Uint8Array>,
	onEvent: (event: ChatEvent) => void,
): Promise<ChatTurnEnd> {
	const turn = turnTracker()
	const parser = createChatStreamParser((event) => {
		turn.observe(event)
		onEvent(event)
	})
	const reader = body.getReader()
	for (;;) {
		const { done, value } = await reader.read()
		if (done) break
		parser.push(value)
	}
	parser.end()
	return turn.end()
}

export function createChatTransport(options: {
	siteUrl: string
	getToken(): Promise<string | null>
	fetch?: typeof globalThis.fetch
}): ChatTransport {
	const doFetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init))
	return {
		async send(request, { onEvent, signal }) {
			if (request.message.length > MAX_CHAT_MESSAGE)
				return failed("message_too_long", TOO_LONG, "not_sent")
			const token = await options.getToken()
			if (!token) return failed("signed_out", SIGNED_OUT, "not_sent")
			if (signal?.aborted) return { status: "aborted", sent: false }
			try {
				const response = await doFetch(`${options.siteUrl}/agent/chat/stream`, {
					method: "POST",
					headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
					body: JSON.stringify({ ...request, drafts: true }),
					signal,
				})
				if (response.status === 401) return failed("signed_out", SIGNED_OUT, "rejected")
				if (!response.ok || !response.body)
					return failed(`http_${response.status}`, ERROR_COPY.generic, "rejected")
				return await readTurn(response.body, onEvent)
			} catch {
				if (signal?.aborted) return { status: "aborted", sent: true }
				return failed("connection_lost", ERROR_COPY.unknown, "unknown")
			}
		},
	}
}
