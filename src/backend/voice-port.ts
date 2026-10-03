// The voice seam's two ports (ADR 0004; plan 1.9), as types only: S9 implements the browser
// transport in voice-live.ts (WebRTC to GPT-Live) and the controller in domains/voice; the fakes
// implement the same shapes. The voice backend is the `agent/live:*` functions; the transport is
// the media and data channel. Neither knows about React.

/** One line of what was said, in call time. */
export interface TranscriptLine {
	speaker: "user" | "assistant"
	text: string
	startMs: number
	endMs: number
}

export type VoiceCloseReason =
	| "close_requested"
	| "expired"
	| "content"
	| "remote_hangup"
	| "connection_lost"

/** What `agent/live:startLiveSession` answers: an SDP answer, or the reason voice is unavailable. */
export type LiveSessionStart =
	| { ok: true; sessionRowId: string; answerSdp: string; expiresAt?: number }
	| { ok: false; code: "s2s_disabled" | "engine_realtime" | "no_consent" | string; message: string }

/** The `agent/live:*` calls the controller makes. */
export interface VoiceBackend {
	startLiveSession(input: {
		sdp: string
		consent: boolean
		clientBuild?: string
		replacesSessionRowId?: string
	}): Promise<LiveSessionStart>
	submitVoiceTurn(input: {
		sessionRowId: string
		delegationId: string
		offsetMs: number
		transcript: TranscriptLine[]
	}): Promise<unknown>
	recordVoiceExchange(input: {
		sessionRowId: string
		transcript: TranscriptLine[]
		heardThroughMs?: number
	}): Promise<unknown>
	reportVoiceUsage(input: {
		sessionRowId: string
		seconds: number
		final: boolean
		confirmed: boolean
		closeReason?: VoiceCloseReason
		endReason?: string
	}): Promise<unknown>
}

export type VoiceTransportEvent =
	| { type: "open" }
	| { type: "message"; data: unknown }
	| { type: "level"; input: number; output: number }
	| { type: "closed"; reason: VoiceCloseReason }
	| { type: "failed"; message: string }

/** The browser side of a call: microphone, remote audio and the event channel. */
export interface VoiceTransport {
	/** Creates the offer; the controller sends it to `startLiveSession` and returns the answer. */
	connect(exchangeOffer: (sdp: string) => Promise<string>): Promise<void>
	send(event: Record<string, unknown>): void
	setMuted(muted: boolean): void
	close(reason: VoiceCloseReason): void
	subscribe(listener: (event: VoiceTransportEvent) => void): () => void
}
