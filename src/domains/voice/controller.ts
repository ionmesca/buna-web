// The voice engine on GPT-Live (`gpt-live-1`, client delegation), framework-free: a port of native
// LiveVoiceController. The browser holds the call; every delegated spoken request becomes an
// ordinary durable chat turn, and the voice paraphrases the chat row. The UI reads one snapshot
// (connection and turn planes, words, levels) through `subscribe` / `getSnapshot`.
import type { VoiceEndReason } from "@/backend/voice-live"
import { Call, type CallDeps } from "./call"
import { forget, inFlightThroughMs } from "./delegations"
import { handleEvent } from "./events"
import { openSession, retire } from "./lifecycle"
import { VOICE_TIMING, type VoiceConnection, type VoiceTiming, type VoiceTurn } from "./machine"
import { cancelSessionWork, reconnect, wrapUpSpeech } from "./reconnect"
import { endSpeaking, finishReply, refreshTurn } from "./speaking"
import { createFeedRelay, createTimeline } from "./timeline"

export interface VoiceSnapshot {
	connection: VoiceConnection
	turn: VoiceTurn
	/** What the person has said since the voice last spoke (the live caption). */
	draft: string
	/** The reply as far as the audio has played. */
	readbackText: string | null
	/** The whole reply, published once when it finished on its own (a cut reply never sets it). */
	completedReply: string | null
	muted: boolean
	/** Smoothed mic level 0…1 for the listening glow. */
	amplitude: number
	reconnecting: boolean
	quietWarning: boolean
	/** The person tapped stop on a reply; cleared when they speak or a result is spoken. */
	silenced: boolean
}

export interface VoiceController {
	getSnapshot(): VoiceSnapshot
	subscribe(listener: () => void): () => void
	start(): Promise<void>
	stop(endReason?: VoiceEndReason): void
	/** The page's person or household changed: hang up as stop does, but hand no words back. */
	leave(): void
	toggleMute(): void
	tapToSilence(): void
	/** The page is going away (pagehide): close now and send the bill with keepalive. */
	unload(): void
}

export type VoiceControllerDeps = Omit<CallDeps, "timing"> & { timing?: Partial<VoiceTiming> }

const snapshotOf = (call: Call): VoiceSnapshot => ({
	connection: call.connection,
	turn: call.turn,
	draft: call.draft,
	readbackText: call.readbackText,
	completedReply: call.completedReply,
	muted: call.muted,
	amplitude: call.amplitude,
	reconnecting: call.reconnecting,
	quietWarning: call.quietWarning,
	silenced: call.silenced,
})

const same = (a: VoiceSnapshot, b: VoiceSnapshot) =>
	(Object.keys(a) as Array<keyof VoiceSnapshot>).every((key) => a[key] === b[key])

class LiveVoiceController implements VoiceController {
	private readonly call: Call
	private readonly listeners = new Set<() => void>()
	private snapshot: VoiceSnapshot

	constructor(deps: VoiceControllerDeps) {
		this.call = new Call(
			{ ...deps, timing: { ...VOICE_TIMING, ...deps.timing } },
			{
				publish: () => this.publish(),
				handle: (event) => handleEvent(this.call, event),
				refreshTurn: () => refreshTurn(this.call),
				end: (endReason, finalState) => this.end(endReason, finalState),
				stop: (endReason) => this.stop(endReason),
				reconnect: (trigger, from) => reconnect(this.call, trigger, from),
			},
		)
		this.snapshot = snapshotOf(this.call)
	}

	getSnapshot = (): VoiceSnapshot => this.snapshot

	subscribe = (listener: () => void): (() => void) => {
		this.listeners.add(listener)
		return () => this.listeners.delete(listener)
	}

	private publish(): void {
		const next = snapshotOf(this.call)
		if (same(next, this.snapshot)) return
		this.snapshot = next
		for (const listener of [...this.listeners]) listener()
	}

	async start(): Promise<void> {
		const call = this.call
		const state = call.connection.state
		if (state !== "idle" && state !== "error") return
		call.gen += 1
		const gen = call.gen
		this.resetConversation()
		call.reconnectAttempts = 0
		call.reconnectFrom = null
		call.lastSessionRowId = null
		// A fresh call is seeded from the thread: facts queued for the last one would contradict it.
		// Only a reconnect keeps the relay (native start()).
		call.feedRelay = createFeedRelay()
		call.seen.clear()
		call.reconnecting = false
		call.hasBeenLive = false
		call.connection = { state: "requestingMic" }
		this.publish()
		await openSession(call, gen)
		this.publish()
	}

	stop(endReason: VoiceEndReason = "user_stop"): void {
		if (this.call.connection.state === "idle") return
		this.end(endReason, { state: "idle" })
	}

	leave(): void {
		if (this.call.connection.state === "idle") return
		this.end("user_stop", { state: "idle" }, false)
	}

	/**
	 * One teardown for stop, failure and server-ordered ends: the UI settles at once. Unanswered
	 * words go back to the chat draft unless the call is leaving its scope (`handBack` false).
	 */
	private end(endReason: VoiceEndReason, finalState: VoiceConnection, handBack = true): void {
		const call = this.call
		if (call.isLive()) wrapUpSpeech(call, handBack ? inFlightThroughMs(call) : null)
		call.gen += 1
		cancelSessionWork(call)
		for (const id of [...call.delegations.keys()]) forget(call, id)
		retire(call, endReason, true)
		this.resetConversation()
		call.reconnecting = false
		call.connection = finalState
		this.publish()
	}

	private resetConversation(): void {
		const call = this.call
		call.outbox = []
		call.timeline = createTimeline()
		call.lastInputAt = null
		call.awaitingAnswer = false
		call.lastOutputDeltaAt = null
		call.order = []
		call.silenced = false
		endSpeaking(call)
		call.draft = ""
		call.completedReply = null
		call.turn = "idle"
	}

	toggleMute(): void {
		const call = this.call
		call.muted = !call.muted
		call.transport?.setMuted(call.isLive() ? call.muted : true)
		if (call.isLive() && !call.awaitingStart)
			call.send({ type: call.muted ? "session.input_audio.mute" : "session.input_audio.unmute" })
		this.publish()
	}

	/** The local half of an interrupt: playback off now, and the voice told to stop. */
	tapToSilence(): void {
		const call = this.call
		if (call.turn !== "speaking") return
		call.transport?.setRemoteAudioEnabled(false)
		call.silenced = true
		call.send({
			type: "session.instructions.append",
			delegation_id: null,
			content: "The person tapped stop. Stop speaking and wait.",
		})
		finishReply(call, true)
		refreshTurn(call)
	}

	unload(): void {
		const call = this.call
		const session = call.session
		const transport = call.transport
		const { state } = call.connection
		if (!transport && (state === "idle" || state === "error")) return
		// Only a session the server opened is closed and billed. A start still on its way (waiting on
		// the microphone or for the household, lifecycle.ts) has no row yet, and a rebuild between
		// attempts has no transport either: both just stop.
		if (session && transport) {
			call.sendNow({ type: "session.close" })
			const elapsed = (call.now() - session.openedAt) / 1000
			const floor = call.deps.timing.minimumBilledSeconds
			call.deps.backend.reportOnUnload({
				sessionRowId: session.rowId,
				seconds: Math.max(call.usageSeconds ?? 0, elapsed, floor),
				confirmed: false,
				final: true,
				endReason: "background",
				closeReason: "connection_lost",
			})
		}
		call.gen += 1
		cancelSessionWork(call)
		for (const id of [...call.delegations.keys()]) forget(call, id)
		// The page may come back from the back/forward cache: nothing of this call may reach the next.
		call.session = null
		call.transport = null
		call.usageSeconds = null
		call.lastUsageReportAt = null
		call.serverClosed = null
		call.awaitingStart = false
		call.signaling = false
		if (transport) {
			transport.onEvent = null
			transport.close()
		}
		this.resetConversation()
		call.reconnecting = false
		call.connection = { state: "idle" }
		this.publish()
	}
}

export function createVoiceController(deps: VoiceControllerDeps): VoiceController {
	return new LiveVoiceController(deps)
}
