// The call's turn plane: the person's words, Buna's reply and when it is speaking (GPT-Live has no
// playback-done event, so output level plus transcript timing decide), exchanges the voice handled
// alone, and the quiet clock. A port of the matching parts of native LiveVoiceController.

import type { Call } from "./call"
import { deriveTurn } from "./machine"
import type { TranscriptDelta } from "./timeline"

export function inputDelta(call: Call, delta: TranscriptDelta): void {
	if (!call.isLive()) return
	if (call.silenced) {
		call.silenced = false
		call.transport?.setRemoteAudioEnabled(true)
	}
	// Barge-in: what was heard is the record of the cut reply.
	if (call.speakingSignal || call.timeline.replyIsOpen) finishReply(call, true)
	call.timeline.append(delta)
	call.lastInputAt = call.now()
	call.awaitingAnswer = true
	call.draft = call.timeline.userDraft()
	refreshTurn(call)
}

export function outputDelta(call: Call, delta: TranscriptDelta): void {
	if (!call.isLive() || call.silenced) return
	if (!call.timeline.replyIsOpen) call.completedReply = null
	call.timeline.append(delta)
	call.draft = call.timeline.userDraft()
	call.lastOutputDeltaAt = call.now()
	call.awaitingAnswer = false
	call.suppressSpeaking = false
	call.cancelReplyDone?.()
	call.cancelReplyDone = undefined
	evaluateSpeaking(call)
}

/** Recomputes the turn; an idle turn is when a due refresh rebuilds the call. */
export function refreshTurn(call: Call): void {
	const at = call.now()
	const t = call.deps.timing
	const sinceInputMs = call.lastInputAt === null ? Number.POSITIVE_INFINITY : at - call.lastInputAt
	const next = deriveTurn({
		speaking: call.speakingSignal,
		awaitingAnswer: call.awaitingAnswer,
		sinceInputMs,
		workInFlight: call.delegations.size > 0,
		timing: t,
	})
	if (call.awaitingAnswer && sinceInputMs >= t.committingGiveUp) call.awaitingAnswer = false
	call.turn = next
	if (next === "idle" && call.refreshDue && call.isLive()) {
		call.refreshDue = false
		void call.hooks.reconnect("refresh", call.gen)
		call.hooks.publish()
		return
	}
	updateQuietClock(call)
	call.hooks.publish()
}

export function evaluateSpeaking(call: Call): void {
	const at = call.now()
	const t = call.deps.timing
	const deltaActive =
		call.lastOutputDeltaAt !== null && at - call.lastOutputDeltaAt < t.outputDeltaFresh
	const active = !call.silenced && !call.suppressSpeaking && (call.levelActive || deltaActive)
	if (active && !call.speakingSignal) {
		call.speakingSignal = true
		call.replyOnsetAt ??= at
	} else if (!active && call.speakingSignal) {
		call.speakingSignal = false
		scheduleReplyDone(call)
	}
	const anchor = call.timeline.replyStartMs()
	if (call.speakingSignal && call.replyOnsetAt !== null && anchor !== undefined) {
		const revealed = call.timeline.replyText(anchor + (at - call.replyOnsetAt))
		call.readbackText = revealed || null
	}
	refreshTurn(call)
}

/** No playback-done event exists: the falling edge plus a quiet beat ends the reply. */
function scheduleReplyDone(call: Call): void {
	call.cancelReplyDone?.()
	call.cancelReplyDone = call.deps.clock.after(call.deps.timing.replyDoneAfter, () => {
		call.cancelReplyDone = undefined
		if (call.speakingSignal) return
		finishReply(call, false)
		refreshTurn(call)
	})
}

/**
 * Closes the reply. A natural end publishes the whole transcript; a cut one records only what was
 * heard. Either way an exchange the voice handled alone lands in the thread.
 */
export function finishReply(call: Call, interrupted: boolean): void {
	if (!call.timeline.replyIsOpen) {
		endSpeaking(call)
		return
	}
	const anchor = call.timeline.replyStartMs()
	let heard: number | undefined
	if (interrupted && call.replyOnsetAt !== null && anchor !== undefined)
		heard = anchor + (call.now() - call.replyOnsetAt)
	else if (interrupted) heard = anchor
	if (!interrupted) call.completedReply = call.timeline.replyText().trim() || null
	call.timeline.endReply()
	endSpeaking(call)
	if (interrupted) call.suppressSpeaking = true
	recordExchange(call, heard)
}

export function endSpeaking(call: Call): void {
	call.speakingSignal = false
	call.levelActive = false
	call.levelAboveCount = 0
	call.replyOnsetAt = null
	call.cancelReplyDone?.()
	call.cancelReplyDone = undefined
	call.readbackText = null
}

/**
 * Not while a delegation still waits to be submitted: its request is in the same pending speech,
 * and recording it as an exchange would consume it first.
 */
export function recordExchange(call: Call, heardThroughMs: number | undefined): void {
	const session = call.session
	if (!session || !call.timeline.hasPendingUserSpeech()) return
	if ([...call.delegations.values()].some((d) => d.runId === undefined)) return
	const transcript = call.timeline.pending()
	call.deps.backend
		.recordVoiceExchange({
			sessionRowId: session.rowId,
			transcript,
			...(heardThroughMs === undefined ? {} : { heardThroughMs }),
		})
		.then(
			(result) => {
				if (call.session?.rowId !== session.rowId) return
				call.timeline.consume(result.consumedThroughMs)
				call.draft = call.timeline.userDraft()
				call.hooks.publish()
			},
			() => {},
		)
}

/** Runs only while idle with nothing in flight: a pending delegation is not quiet. */
function updateQuietClock(call: Call): void {
	const session = call.session
	if (!call.isLive() || call.turn !== "idle" || call.delegations.size > 0 || !session) {
		disarmQuiet(call)
		return
	}
	if (call.cancelQuiet) return
	const gen = call.gen
	let cancelEnd: (() => void) | undefined
	const cancelWarn = call.deps.clock.after(session.quietMs, () => {
		if (call.gen !== gen) return
		call.quietWarning = true
		call.hooks.publish()
		cancelEnd = call.deps.clock.after(session.quietWarningMs, () => {
			if (call.gen === gen) call.hooks.stop("watchdog")
		})
	})
	call.cancelQuiet = () => {
		cancelWarn()
		cancelEnd?.()
	}
}

export function disarmQuiet(call: Call): void {
	call.cancelQuiet?.()
	call.cancelQuiet = undefined
	call.quietWarning = false
}

export function startLevelPolling(call: Call): void {
	if (call.cancelLevelPoll) return
	call.levelPeak = 0
	const gen = call.gen
	let cancelled = false
	let cancelNext: (() => void) | undefined
	const tick = async () => {
		if (cancelled || call.gen !== gen) return
		await pollLevels(call)
		if (!cancelled && call.gen === gen)
			cancelNext = call.deps.clock.after(call.deps.timing.levelPoll, tick)
	}
	call.cancelLevelPoll = () => {
		cancelled = true
		cancelNext?.()
	}
	void tick()
}

export function stopLevelPolling(call: Call): void {
	call.cancelLevelPoll?.()
	call.cancelLevelPoll = undefined
	call.levelPeak = 0
	call.amplitude = 0
}

async function pollLevels(call: Call): Promise<void> {
	const t = call.deps.timing
	const raw = await call.transport?.sampleOutputLevel()
	const at = call.now()
	if (typeof raw === "number" && raw >= t.outputLevelThreshold) {
		call.levelAboveCount += 1
		call.lastLevelAboveAt = at
		if (call.levelAboveCount >= 2 && !call.suppressSpeaking) call.levelActive = true
	} else if (typeof raw === "number") {
		call.levelAboveCount = 0
		if (call.levelActive && at - (call.lastLevelAboveAt ?? at) >= t.speakingOffAfter)
			call.levelActive = false
	} else {
		call.levelAboveCount = 0
		call.levelActive = false
	}
	evaluateSpeaking(call)
	const listening = call.isLive() && (call.turn === "idle" || call.turn === "listening")
	const input = listening ? await call.transport?.sampleInputLevel() : null
	if (typeof input !== "number") {
		call.amplitude = 0
		return
	}
	const clamped = Math.min(Math.max(input, 0), 1)
	call.levelPeak = Math.max(clamped, call.levelPeak * 0.995)
	call.amplitude += (Math.min(clamped / Math.max(call.levelPeak, 0.05), 1) - call.amplitude) * 0.3
	call.hooks.publish()
}
