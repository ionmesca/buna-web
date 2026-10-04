// Opening, closing and rebuilding a GPT-Live call: microphone, offer, `startLiveSession`, answer,
// `session.started`; the graceful close and its bill; up to two silent rebuilds seeded by the server
// from the thread. A port of the lifecycle half of native LiveVoiceController.
import { MicError, type VoiceEndReason, type VoiceTransport } from "@/backend/voice-live"
import type { Call, LiveSession } from "./call"
import { usageSecondsIn } from "./call"
import { scheduleFeedFlush, watchFeed } from "./delegations"
import { isTerminal, startError, type VoiceErrorReason } from "./machine"
import { startLevelPolling } from "./speaking"

class StartRefusal extends Error {
	readonly code: string
	constructor(code: string) {
		super(code)
		this.code = code
	}
}

const KNOWN_CLOSE = ["close_requested", "expired", "content", "remote_hangup", "connection_lost"]

/**
 * Microphone, peer, offer, `startLiveSession`, answer. True once the transport is up;
 * `session.started` completes the open. A rebuild keeps the call `connecting` on a failure it
 * will retry, so a passing error face never lets a Retry start a second call over this one.
 */
export async function openSession(call: Call, gen: number, rebuilding = false): Promise<boolean> {
	const fail = (reason: VoiceErrorReason) => {
		if (!rebuilding || isTerminal(reason)) call.connection = { state: "error", reason }
	}
	const transport = call.deps.makeTransport()
	call.transport = transport
	call.startedBeforeAnswer = false
	transport.onEvent = (event) => {
		if (call.gen === gen) call.hooks.handle(event)
	}
	// Born muted: the mic stays shut until `session.started`.
	transport.setMuted(true)
	try {
		await transport.openMic()
	} catch (error) {
		if (call.gen !== gen) return false
		transport.close()
		call.transport = null
		fail(error instanceof MicError ? error.problem : "unknown")
		return false
	}
	if (call.gen !== gen) {
		transport.close()
		return false
	}
	if (!rebuilding) call.connection = { state: "connecting" }
	call.hooks.publish()
	const replacing = call.lastSessionRowId
	call.signaling = true
	try {
		await transport.connect((sdp) => exchange(call, gen, sdp, replacing))
	} catch (error) {
		if (call.gen !== gen) return false
		call.signaling = false
		transport.onEvent = null
		transport.close()
		call.transport = null
		if (error instanceof StartRefusal) fail(startError(error.code))
		else {
			if (call.session) reportFinal(call, call.session, undefined, undefined, "unknown")
			call.session = null
			fail("unknown")
		}
		return false
	}
	if (call.gen !== gen) return false
	call.signaling = false
	call.awaitingStart = true
	if (call.startedBeforeAnswer) sessionStarted(call)
	else armReadyTimeout(call, gen)
	return true
}

async function exchange(call: Call, gen: number, sdp: string, replacing: string | null) {
	// The backend picks the household when a call starts (a rebuild too): while the page cannot tell
	// whose it is, or is offline, the request waits, bounded (CallDeps.mayStart). Another household
	// or person answering ends the call meanwhile (room.ts), which moves the generation; the same
	// one answering, or the connection returning, lets it go.
	await untilMayStart(call, gen)
	// A start the person already left must not reach the server: every new start ends the person's
	// other Live rows, so it would end the call that replaced it.
	if (call.gen !== gen) throw new Error("cancelled")
	if (!mayStart(call)) throw new Error("The start could not be sent in time")
	const consent = call.deps.hasConsent()
	const result = await call.deps.backend.startLiveSession({
		sdp,
		consent,
		...(replacing ? { replacesSessionRowId: replacing } : {}),
	})
	if (!result.ok) throw new StartRefusal(result.error)
	if (call.gen !== gen) {
		// The person left while the call was being created: settle its bill.
		void call.deps.backend
			.reportVoiceUsage({
				sessionRowId: result.sessionRowId,
				seconds: call.deps.timing.minimumBilledSeconds,
				confirmed: false,
				final: true,
				endReason: "user_stop",
				closeReason: "connection_lost",
			})
			.catch(() => {})
		throw new Error("cancelled")
	}
	const t = call.deps.timing
	call.session = {
		rowId: result.sessionRowId,
		liveSessionId: result.liveSessionId,
		openedAt: call.now(),
		quietMs: result.limits?.quietMs ?? t.quietTimeout,
		quietWarningMs: result.limits?.quietWarningMs ?? t.quietWarning,
	}
	call.lastSessionRowId = result.sessionRowId
	return result.answerSdp
}

const mayStart = (call: Call) => call.deps.mayStart?.() ?? true

async function untilMayStart(call: Call, gen: number): Promise<void> {
	const deadline = call.now() + call.deps.timing.sessionReadyTimeout
	while (!mayStart(call) && call.gen === gen && call.now() < deadline) await call.sleep(50)
}

function armReadyTimeout(call: Call, gen: number): void {
	call.cancelReadyTimeout?.()
	call.cancelReadyTimeout = call.deps.clock.after(call.deps.timing.sessionReadyTimeout, () => {
		if (call.gen !== gen || !call.awaitingStart) return
		call.sendNow({ type: "session.close" })
		if (call.reconnecting) void call.hooks.reconnect("drop", gen)
		else call.hooks.end("unknown", { state: "error", reason: "connectionLost" })
	})
}

export function sessionStarted(call: Call): void {
	if (!call.awaitingStart || !call.session) return
	call.awaitingStart = false
	call.cancelReadyTimeout?.()
	call.transport?.setMuted(call.muted)
	if (call.muted) call.sendNow({ type: "session.input_audio.mute" })
	// The server floors the cursor at the row's mint, so nothing between the seed and now slips.
	if (!call.hasBeenLive) call.feedSinceMs = 0
	call.connection = { state: "live" }
	call.hasBeenLive = true
	call.lastLiveAt = call.now()
	call.reconnecting = false
	call.feedRetries = 0
	watchFeed(call)
	scheduleFeedFlush(call)
	startLevelPolling(call)
	const queued = call.outbox
	call.outbox = []
	for (const event of queued) call.sendNow(event)
	call.hooks.refreshTurn()
}

/** Unconfirmed bills use this device's clock, never less than the create charge. */
export function reportFinal(
	call: Call,
	session: LiveSession,
	seconds: number | undefined,
	closeReason: string | undefined,
	endReason: VoiceEndReason,
	confirmed = false,
): void {
	const elapsed = (call.now() - session.openedAt) / 1000
	const billed = confirmed
		? (seconds ?? 0)
		: Math.max(seconds ?? 0, elapsed, call.deps.timing.minimumBilledSeconds)
	const reason = closeReason && KNOWN_CLOSE.includes(closeReason) ? closeReason : "connection_lost"
	void call.deps.backend
		.reportVoiceUsage({
			sessionRowId: session.rowId,
			seconds: billed,
			confirmed,
			final: true,
			endReason,
			closeReason: reason as never,
		})
		.catch(() => {})
}

/**
 * Closes the current call. Graceful means `session.close` and a bounded wait for `session.closed`,
 * whose usage makes the bill confirmed.
 */
export function retire(call: Call, endReason: VoiceEndReason, gracefully: boolean): void {
	const transport = call.transport
	const session = call.session
	const wasStarted = !call.awaitingStart && !call.signaling && session !== null
	const lastUsage = call.usageSeconds ?? undefined
	const alreadyClosed = call.serverClosed
	call.serverClosed = null
	call.transport = null
	call.session = null
	call.awaitingStart = false
	call.signaling = false
	call.usageSeconds = null
	call.lastUsageReportAt = null
	// The mic goes now; the connection waits for the server's close and its usage.
	transport?.releaseMic()
	transport?.setRemoteAudioEnabled(false)
	let finished = false
	const finish = (closed: { seconds?: number; reason?: string } | null) => {
		if (finished) return
		finished = true
		if (session) {
			const seconds = closed?.seconds ?? lastUsage
			reportFinal(call, session, seconds, closed?.reason, endReason, closed?.seconds !== undefined)
		}
		closeTransport(transport)
	}
	if (!transport || !gracefully || !wasStarted || alreadyClosed) {
		finish(alreadyClosed)
		return
	}
	transport.onEvent = (event) => {
		if (event.type !== "session.closed") return
		const seconds = usageSecondsIn(event)
		finish({
			...(seconds === undefined ? {} : { seconds }),
			...(typeof event.reason === "string" ? { reason: event.reason } : {}),
		})
	}
	call.sendNow({ type: "session.close" }, transport)
	call.deps.clock.after(call.deps.timing.closeWait, () => finish(null))
}

function closeTransport(transport: VoiceTransport | null): void {
	if (!transport) return
	transport.onEvent = null
	transport.close()
}
