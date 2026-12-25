// What GPT-Live says over the data channel, dispatched to the call's parts (native
// LiveVoiceController.handle and its usage, close and error branches).
import type { VoiceEvent } from "@/backend/voice-live"
import { type Call, numberIn, usageSecondsIn } from "./call"
import { delegationCreated } from "./delegations"
import { sessionStarted } from "./lifecycle"
import { finishReply, inputDelta, outputDelta, refreshTurn } from "./speaking"
import type { TranscriptDelta } from "./timeline"

function deltaIn(speaker: TranscriptDelta["speaker"], event: VoiceEvent): TranscriptDelta | null {
	const raw = typeof event.delta === "string" ? event.delta : event.text
	const text = typeof raw === "string" ? raw : ""
	if (!text) return null
	const startMs = numberIn(event.start_ms) ?? 0
	return { speaker, text, startMs, endMs: Math.max(startMs, numberIn(event.end_ms) ?? startMs) }
}

export function handleEvent(call: Call, event: VoiceEvent): void {
	switch (event.type) {
		case "session.started":
			if (call.awaitingStart) sessionStarted(call)
			else call.startedBeforeAnswer = true
			return
		case "session.input_transcript.delta": {
			const delta = deltaIn("user", event)
			if (delta) inputDelta(call, delta)
			return
		}
		case "session.output_transcript.delta": {
			const delta = deltaIn("assistant", event)
			if (delta) outputDelta(call, delta)
			return
		}
		case "session.delegation.created": {
			const nested = (event.delegation ?? {}) as Record<string, unknown>
			const id = typeof nested.id === "string" ? nested.id : String(event.delegation_id ?? "")
			delegationCreated(call, id, numberIn(event.offset_ms) ?? numberIn(nested.offset_ms) ?? 0)
			return
		}
		case "session.usage.updated":
			usageUpdated(call, event)
			return
		case "session.closed":
			sessionClosed(call, event)
			return
		case "error":
			errorEvent(call, event)
			return
		default:
			return
	}
}

/** Bills every interval as confirmed usage; the server may end the call in its answer. */
function usageUpdated(call: Call, event: VoiceEvent): void {
	const seconds = usageSecondsIn(event)
	const session = call.session
	if (seconds === undefined || !session) return
	call.usageSeconds = seconds
	const window = event.context_window as { usage_ratio?: unknown } | undefined
	const ratio = numberIn(window?.usage_ratio)
	if (ratio !== undefined && ratio >= 0.9) {
		call.refreshDue = true
		refreshTurn(call)
	}
	const at = call.now()
	const interval = call.deps.timing.usageReportInterval
	if (call.lastUsageReportAt !== null && at - call.lastUsageReportAt < interval) return
	call.lastUsageReportAt = at
	const gen = call.gen
	const report = { sessionRowId: session.rowId, seconds, confirmed: true, final: false }
	call.deps.backend.reportVoiceUsage(report).then(
		(answer) => {
			if (answer.continue || call.gen !== gen || !call.isLive()) return
			if (answer.reason === "quota_exhausted")
				call.hooks.end("quota", { state: "error", reason: "outOfMinutes" })
			// A time limit, not a dropped line: it ends the way the quiet clock does.
			else if (answer.reason === "session_cap") call.hooks.stop("watchdog")
			else call.hooks.end("watchdog", { state: "error", reason: "connectionLost" })
		},
		() => {},
	)
}

function sessionClosed(call: Call, event: VoiceEvent): void {
	const seconds = usageSecondsIn(event)
	const reason = typeof event.reason === "string" ? event.reason : undefined
	call.serverClosed = {
		...(seconds === undefined ? {} : { seconds }),
		...(reason === undefined ? {} : { reason }),
	}
	if (reason === "expired") void call.hooks.reconnect("refresh", call.gen)
	else if (reason === "content")
		call.hooks.end("unknown", { state: "error", reason: "connectionLost" })
	else if (reason === "close_requested") call.hooks.end("unknown", { state: "idle" })
	else void call.hooks.reconnect("drop", call.gen)
}

function errorEvent(call: Call, event: VoiceEvent): void {
	const error = (event.error ?? {}) as Record<string, unknown>
	const message = typeof error.message === "string" ? error.message : ""
	if (message === "voice disconnected") {
		void call.hooks.reconnect("drop", call.gen)
		return
	}
	// Moderation cuts the current speech and keeps the session.
	const text = `${error.code ?? ""} ${error.type ?? ""} ${message}`.toLowerCase()
	if (text.includes("moderation") && call.speakingSignal) {
		finishReply(call, true)
		refreshTurn(call)
	}
}
