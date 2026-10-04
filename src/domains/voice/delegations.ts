// Requests the voice delegates. GPT-Live exposes no tools: each `session.delegation.created` waits
// for the person to finish, becomes an ordinary chat turn (`agent/live:submitVoiceTurn`), is
// followed through `agent/live:voiceTurn`, and its progress and settled speech go back to the voice
// as thinking and commentary. The chat row is the record; the voice paraphrases it. A port of the
// delegation half of native LiveVoiceController.
import type { LiveTurn, TranscriptLine } from "@/backend/voice-live"
import type { Call, Delegation } from "./call"

const MAX_APPEND = 1600

export const VOICE_LINES = {
	noRequest: "No request was heard. Ask the person what they want.",
	queueFull: "Too many changes are waiting. Try again in a moment.",
	rejected: "I can't do that right now.",
	stillWorking: "Still working on that. It will show up in the chat when it is done.",
	ceiling:
		"That request is taking too long. If it went through, it will appear in the chat; if the person asks, tell them to check the chat.",
} as const

export function delegationCreated(call: Call, id: string, offsetMs: number): void {
	const session = call.session
	if (!call.isLive() || !session || !id || call.seen.has(id)) return
	call.seen.add(id)
	const delegation: Delegation = {
		id,
		liveSessionId: session.liveSessionId,
		sessionRowId: session.rowId,
		offsetMs,
		submitting: false,
		relayed: new Set(),
		settled: false,
		resubscribes: 0,
	}
	call.delegations.set(id, delegation)
	call.order.push(id)
	call.awaitingAnswer = false
	call.hooks.refreshTurn()
	const createdAt = call.now()
	delegation.cancelCeiling = call.deps.clock.after(call.deps.timing.delegationCeiling, () => {
		if (!call.delegations.has(id)) return
		thinking(call, VOICE_LINES.ceiling, id)
		forget(call, id)
		call.hooks.refreshTurn()
	})
	void runDelegation(call, id, createdAt)
}

/**
 * Settle: until 350 ms after the last input delta, at most 900 ms after the event. With no
 * unconsumed speech yet the transcript may trail the event, so the wait counts from it.
 */
async function runDelegation(call: Call, id: string, createdAt: number): Promise<void> {
	const t = call.deps.timing
	while (call.delegations.get(id)?.submitting === false) {
		const at = call.now()
		const cap = createdAt + t.settleCap
		const last = call.lastInputAt ?? createdAt
		const heard = call.timeline.hasPendingUserSpeech() ? last : Math.max(last, createdAt)
		const target = Math.min(cap, heard + t.settleAfterInput)
		if (target <= at) break
		await call.sleep(target - at)
	}
	const claim = claimSubmit(call, id)
	if (claim) await deliver(call, id, claim.delegation, claim.transcript)
}

/** Once per delegation, whichever comes first: the settle wait or a reconnect. */
export function claimSubmit(
	call: Call,
	id: string,
): { delegation: Delegation; transcript: TranscriptLine[] } | null {
	const delegation = call.delegations.get(id)
	if (!delegation || delegation.submitting) return null
	const transcript = call.timeline.pending()
	delegation.submitting = true
	const ends = transcript.map((d) => d.endMs)
	if (ends.length) delegation.carriedThroughMs = Math.max(...ends)
	return { delegation, transcript }
}

/** Where the newest submit still awaiting its acknowledgment stops carrying words. */
export function inFlightThroughMs(call: Call): number {
	const carried = [...call.delegations.values()]
		.filter((d) => d.submitting && d.runId === undefined)
		.flatMap((d) => (d.carriedThroughMs === undefined ? [] : [d.carriedThroughMs]))
	return carried.length ? Math.max(...carried) : Number.NEGATIVE_INFINITY
}

export async function deliver(
	call: Call,
	id: string,
	delegation: Delegation,
	transcript: TranscriptLine[],
): Promise<void> {
	const input = {
		sessionRowId: delegation.sessionRowId,
		delegationId: id,
		offsetMs: delegation.offsetMs,
		transcript,
	}
	const submit = () => call.deps.backend.submitVoiceTurn(input).catch(() => null)
	// Safe to repeat: the server dedupes on `<liveSessionId>:<delegationId>`.
	let result = await submit()
	if (!result && call.delegations.has(id)) result = await submit()
	if (!call.delegations.has(id)) return
	const cursor = result && "consumedThroughMs" in result ? result.consumedThroughMs : undefined
	if (cursor !== undefined && call.session?.liveSessionId === delegation.liveSessionId) {
		call.timeline.consume(cursor)
		call.draft = call.timeline.userDraft()
	}
	if (result?.status === "admitted" || result?.status === "duplicate")
		follow(call, id, result.runId)
	else if (result?.status === "empty") {
		thinking(call, VOICE_LINES.noRequest, id)
		forget(call, id, false)
	} else if (result?.status === "queue_full") {
		commentary(call, VOICE_LINES.queueFull, id)
		forget(call, id, false)
	} else {
		commentary(call, VOICE_LINES.rejected, id)
		forget(call, id, false)
	}
	call.hooks.refreshTurn()
}

function follow(call: Call, id: string, runId: string): void {
	const delegation = call.delegations.get(id)
	if (!delegation) return
	delegation.runId = runId
	delegation.cancelStillWorking = call.deps.clock.after(call.deps.timing.stillWorking, () => {
		if (call.delegations.get(id)?.settled === false) commentary(call, VOICE_LINES.stillWorking, id)
	})
	watchTurn(call, id)
}

function watchTurn(call: Call, id: string): void {
	const delegation = call.delegations.get(id)
	if (!delegation) return
	delegation.unwatch?.()
	delegation.unwatch = call.deps.backend.watchVoiceTurn(
		{ sessionRowId: delegation.sessionRowId, delegationId: id },
		(turn) => {
			if (turn) turnUpdated(call, id, turn)
		},
		() => turnWatchFailed(call, id),
	)
}

/** A dropped subscription is retried a bounded number of times; then the ceiling lets it go. */
function turnWatchFailed(call: Call, id: string): void {
	const delegation = call.delegations.get(id)
	if (!delegation || delegation.resubscribes >= call.deps.timing.resubscribeCeiling) return
	delegation.resubscribes += 1
	call.deps.clock.after(call.deps.timing.resubscribeDelay, () => {
		if (call.delegations.has(id)) watchTurn(call, id)
	})
}

function turnUpdated(call: Call, id: string, turn: LiveTurn): void {
	const delegation = call.delegations.get(id)
	if (!delegation || delegation.settled) return
	for (const change of turn.changes) {
		if (delegation.relayed.has(change.key)) continue
		delegation.relayed.add(change.key)
		thinking(call, `Saved: ${change.summary}`, id)
	}
	if (turn.state !== "settled") return
	delegation.settled = true
	// A newer request is in flight: this result is context, the newest one is spoken.
	const superseded = call.order.at(-1) !== id
	if (turn.speech) {
		if (superseded) thinking(call, turn.speech, id)
		else commentary(call, turn.speech, id)
	}
	forget(call, id)
	call.hooks.refreshTurn()
}

export function forget(call: Call, id: string, admitted = true): void {
	const delegation = call.delegations.get(id)
	delegation?.unwatch?.()
	delegation?.cancelStillWorking?.()
	delegation?.cancelCeiling?.()
	call.delegations.delete(id)
	if (!admitted) call.order = call.order.filter((other) => other !== id)
}

/** A result for a delegation of an earlier Live session goes in with a null id. */
function delegationIdFor(call: Call, id: string | null): string | null {
	if (id === null) return null
	const delegation = call.delegations.get(id)
	return delegation && delegation.liveSessionId === call.session?.liveSessionId ? id : null
}

export function thinking(call: Call, content: string, id: string | null): void {
	call.send({
		type: "session.thinking.append",
		delegation_id: delegationIdFor(call, id),
		content: content.slice(0, MAX_APPEND),
	})
}

function commentary(call: Call, content: string, id: string): void {
	if (call.silenced) {
		call.silenced = false
		call.transport?.setRemoteAudioEnabled(true)
	}
	call.send({
		type: "session.commentary.append",
		delegation_id: delegationIdFor(call, id),
		content: content.slice(0, MAX_APPEND),
	})
}

// Chat to voice: one-line facts about changes made elsewhere, relayed once each, one window a batch.

export function watchFeed(call: Call): void {
	const session = call.session
	if (!session) return
	call.unwatchFeed?.()
	const rowId = session.rowId
	call.unwatchFeed = call.deps.backend.watchVoiceFeed(
		{ sessionRowId: rowId, sinceMs: call.feedSinceMs },
		(page) => {
			if (call.session?.rowId !== rowId) return
			call.feedRetries = 0
			call.feedRelay.accept(page.lines)
			scheduleFeedFlush(call)
			if (page.cursorMs > call.feedSinceMs) {
				call.feedSinceMs = page.cursorMs
				watchFeed(call)
			}
		},
		() => {
			if (call.session?.rowId !== rowId || call.feedRetries >= call.deps.timing.resubscribeCeiling)
				return
			call.feedRetries += 1
			call.deps.clock.after(call.deps.timing.resubscribeDelay, () => {
				if (call.session?.rowId === rowId && !call.awaitingStart) watchFeed(call)
			})
		},
	)
}

/** One window per batch; also called when a session starts, so lines a reconnect caught go out. */
export function scheduleFeedFlush(call: Call): void {
	if (!call.feedRelay.hasPending() || call.cancelFeedFlush) return
	call.cancelFeedFlush = call.deps.clock.after(call.deps.timing.feedWindow, () => {
		call.cancelFeedFlush = undefined
		const text = call.feedRelay.drain()
		if (text) thinking(call, text, null)
	})
}
