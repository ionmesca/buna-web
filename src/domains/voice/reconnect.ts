// Ending pieces and silent rebuilds: what a call hands back when it goes away mid-conversation, the
// timers one session owns, and up to two rebuilds seeded by the server from the thread (native
// LiveVoiceController.reconnect).
import type { Call } from "./call"
import { claimSubmit, deliver, inFlightThroughMs } from "./delegations"
import { openSession, retire } from "./lifecycle"
import type { VoiceConnection } from "./machine"
import { disarmQuiet, endSpeaking, finishReply, recordExchange, stopLevelPolling } from "./speaking"
import { createTimeline } from "./timeline"

/**
 * Up to two silent rebuilds. Requests still settling go now, against the row that heard them;
 * submits already in flight are waited for, bounded. Unsettled delegations keep their
 * subscriptions; their results go to the new session with a null delegation id.
 */
export async function reconnect(
	call: Call,
	trigger: "drop" | "refresh",
	from: number,
): Promise<void> {
	const up = () => call.connection.state === "live" || call.connection.state === "connecting"
	if (call.gen !== from || call.reconnectFrom === from || !up()) return
	call.reconnectFrom = from
	const t = call.deps.timing
	if (trigger === "drop") {
		if (call.lastLiveAt !== null && call.now() - call.lastLiveAt >= t.reconnectStableLive)
			call.reconnectAttempts = 0
		call.reconnectAttempts += 1
		if (call.reconnectAttempts > Math.max(1, t.reconnectAttemptCeiling)) {
			call.hooks.end("reconnect_exhausted", { state: "error", reason: "connectionLost" })
			return
		}
	}
	if (call.isLive()) {
		const settling = [...call.delegations.values()].some((d) => !d.submitting)
		wrapUpSpeech(call, settling ? null : inFlightThroughMs(call))
	}
	for (const id of call.order) {
		const claim = claimSubmit(call, id)
		if (claim) void deliver(call, id, claim.delegation, claim.transcript)
	}
	const deadline = call.now() + t.submitBeforeRebuild
	const unacked = () => [...call.delegations.values()].some((d) => d.submitting && !d.runId)
	while (unacked() && call.now() < deadline) await call.sleep(20)
	if (call.gen !== from || !up()) return
	await rebuild(call, trigger)
}

async function rebuild(call: Call, trigger: "drop" | "refresh"): Promise<void> {
	call.gen += 1
	const gen = call.gen
	cancelSessionWork(call)
	retire(call, trigger === "drop" ? "transport_drop" : "refresh", false)
	call.timeline = createTimeline()
	call.lastInputAt = null
	call.awaitingAnswer = false
	call.draft = ""
	// The new call's remote audio starts enabled: a stop tapped on the old call must not hide it.
	call.silenced = false
	endSpeaking(call)
	call.lastLiveAt = null
	call.reconnecting = call.hasBeenLive
	call.connection = { state: "connecting" }
	call.hooks.refreshTurn()
	const ok = await openSession(call, gen, true)
	if (call.gen !== gen || ok) return
	const after = call.connection as VoiceConnection
	if (after.state === "error") {
		call.hooks.end("unknown", after)
		return
	}
	const t = call.deps.timing
	if (trigger === "drop" && call.reconnectAttempts < Math.max(1, t.reconnectAttemptCeiling)) {
		await call.sleep(t.reconnectDelay)
		if (call.gen === gen) await call.hooks.reconnect("drop", gen)
		return
	}
	call.hooks.end("reconnect_exhausted", { state: "error", reason: "connectionLost" })
}

/** Stops the timers and subscriptions that belong to one session. */
export function cancelSessionWork(call: Call): void {
	call.cancelReadyTimeout?.()
	call.cancelReadyTimeout = undefined
	call.unwatchFeed?.()
	call.unwatchFeed = undefined
	call.cancelFeedFlush?.()
	call.cancelFeedFlush = undefined
	call.cancelReplyDone?.()
	call.cancelReplyDone = undefined
	stopLevelPolling(call)
	disarmQuiet(call)
	call.refreshDue = false
}

/**
 * The call is going away mid-conversation: an open reply closes as cut, so only what was heard is
 * recorded, and the person's unanswered words that end after `handBackAfterMs` go back to the chat
 * draft (none when null: a submit about to be claimed carries them all).
 */
export function wrapUpSpeech(call: Call, handBackAfterMs: number | null): void {
	if (handBackAfterMs !== null) {
		const spoken = call.timeline.userDraft(handBackAfterMs).trim()
		if (spoken) call.deps.onHandBack?.(spoken)
	}
	if (call.timeline.replyIsOpen) finishReply(call, true)
	else recordExchange(call, undefined)
}
