// The voice seam's two ports (ADR 0004; plan 1.9), as types only. The voice backend is the six
// `agent/live:*` functions; the transport is the microphone, the remote audio and the `oai-events`
// data channel to GPT-Live. Real adapters live in voice-live.ts, fakes in fake/voice.ts + fake/voice-transport.ts and
// fake/handlers/voice.ts. Neither port knows about React. Shapes mirror the native
// LiveVoiceBackend.swift and buna-agent convex/agent/live.ts (contract §14).

/** One transcript delta in call time, exactly as the wire carries it. */
export interface TranscriptLine {
	speaker: "user" | "assistant"
	text: string
	startMs: number
	endMs: number
}

/** `session.closed` reasons the server records. */
export type VoiceCloseReason =
	| "close_requested"
	| "expired"
	| "content"
	| "remote_hangup"
	| "connection_lost"

/** Why a call ended, persisted on the session row (native VoiceEndReason). */
export type VoiceEndReason =
	| "user_stop"
	| "transport_drop"
	| "reconnect_exhausted"
	| "watchdog"
	| "background"
	| "audio_interruption"
	| "refresh"
	| "quota"
	| "unknown"

export interface LiveLimits {
	quietMs: number
	quietWarningMs: number
	maxSessionMs: number
}

/** `startLiveSession`: the SDP answer, or the gate that refused (`consent_required`, …). */
export type LiveStart =
	| {
			ok: true
			sessionRowId: string
			liveSessionId: string
			answerSdp: string
			limits?: LiveLimits
	  }
	| { ok: false; error: string }

export type LiveSubmit =
	| { status: "admitted" | "duplicate"; runId: string; consumedThroughMs?: number }
	| { status: "empty"; consumedThroughMs: number }
	| { status: "queue_full" }
	| { status: "rejected"; error: string }

export interface LiveTurn {
	runId: string
	state: "queued" | "running" | "settled"
	outcome?: string
	changes: Array<{ key: string; summary: string }>
	speech?: string
}

export interface LiveFeedPage {
	lines: Array<{ key: string; at: number; text: string }>
	cursorMs: number
}

export interface UsageReport {
	sessionRowId: string
	seconds: number
	confirmed: boolean
	final: boolean
	endReason?: VoiceEndReason
	closeReason?: VoiceCloseReason
}

export interface UsageAnswer {
	continue: boolean
	reason?: string
}

/** The `agent/live:*` calls the controller makes. Household and user come from auth, never here. */
export interface VoiceBackend {
	startLiveSession(input: {
		sdp: string
		consent: boolean
		replacesSessionRowId?: string
	}): Promise<LiveStart>
	submitVoiceTurn(input: {
		sessionRowId: string
		delegationId: string
		offsetMs: number
		transcript: TranscriptLine[]
	}): Promise<LiveSubmit>
	recordVoiceExchange(input: {
		sessionRowId: string
		transcript: TranscriptLine[]
		heardThroughMs?: number
	}): Promise<{ consumedThroughMs: number }>
	reportVoiceUsage(report: UsageReport): Promise<UsageAnswer>
	/** A live subscription; `onFailure` runs once when it dies. Returns the unsubscribe. */
	watchVoiceTurn(
		input: { sessionRowId: string; delegationId: string },
		onValue: (turn: LiveTurn | null) => void,
		onFailure: () => void,
	): () => void
	watchVoiceFeed(
		input: { sessionRowId: string; sinceMs: number },
		onValue: (page: LiveFeedPage) => void,
		onFailure: () => void,
	): () => void
	/** The page is going away: a final report that must outlive it (keepalive), best effort. */
	reportOnUnload(report: UsageReport): void
}

/** Why the microphone could not open (getUserMedia's error names, mapped). */
export type MicProblem = "micBlocked" | "micNotFound" | "micInUse"

export class MicError extends Error {
	override name = "MicError"
	readonly problem: MicProblem
	constructor(problem: MicProblem) {
		super(problem)
		this.problem = problem
	}
}

/** One parsed data-channel event (`{ type, … }`). */
export type VoiceEvent = { type: string } & Record<string, unknown>

/** The browser side of a call: microphone, remote audio and the event channel. */
export interface VoiceTransport {
	/** Opens the microphone (inside the tap's user gesture). Throws MicError. */
	openMic(): Promise<void>
	/**
	 * Builds the peer connection (mic track born muted, `oai-events` channel created before the
	 * offer), waits for ICE gathering (non-trickle, capped), hands the offer SDP to `exchangeOffer`
	 * and applies the answer.
	 */
	connect(exchangeOffer: (sdp: string) => Promise<string>): Promise<void>
	/** Queued until the data channel opens. */
	send(event: Record<string, unknown>): void
	setMuted(muted: boolean): void
	setRemoteAudioEnabled(enabled: boolean): void
	/**
	 * Stops the microphone now (the browser's indicator goes off) while the connection stays up for
	 * the server's close and its usage. A hang-up does this first. Idempotent.
	 */
	releaseMic(): void
	/** Stops every track and closes the connection. Idempotent. */
	close(): void
	/** Linear mic level 0…1, or null with no live sender or while muted. */
	sampleInputLevel(): Promise<number | null>
	/** Linear level 0…1 of the audio received from GPT-Live, or null. */
	sampleOutputLevel(): Promise<number | null>
	/**
	 * Data-channel events, plus `{ type: "error", error: { message: "voice disconnected" } }` when
	 * the connection fails, as native does.
	 */
	onEvent: ((event: VoiceEvent) => void) | null
}
