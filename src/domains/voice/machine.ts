// The voice call's pure rules: the timing knobs, how a refused start reads, which failures end a
// call for good, the turn plane, and what the live bar says. Ports of native LiveVoiceTiming,
// LiveVoiceController.startError, VoiceErrorReason and LiveVoiceBarPhase. No React, no backend.

/** Every knob of the call's turn machine (native LiveVoiceTiming), in milliseconds. */
export const VOICE_TIMING = {
	sessionReadyTimeout: 8000,
	/** A delegation waits until 350 ms after the last input delta… */
	settleAfterInput: 350,
	/** …but never longer than this after `session.delegation.created`. */
	settleCap: 900,
	stillWorking: 45_000,
	delegationCeiling: 120_000,
	submitBeforeRebuild: 2000,
	resubscribeDelay: 1000,
	resubscribeCeiling: 2,
	feedWindow: 1500,
	usageReportInterval: 10_000,
	closeWait: 3000,
	reconnectDelay: 350,
	reconnectAttemptCeiling: 2,
	reconnectStableLive: 60_000,
	levelPoll: 55,
	listeningFresh: 600,
	committingGap: 500,
	committingGiveUp: 6000,
	speakingOffAfter: 600,
	outputDeltaFresh: 400,
	replyDoneAfter: 800,
	outputLevelThreshold: 0.02,
	/** Used only when the start answer carries no limits (owner ruling: 240 s, then 30 s). */
	quietTimeout: 240_000,
	quietWarning: 30_000,
	/** Unconfirmed bills never go below GPT-Live's create charge. */
	minimumBilledSeconds: 15,
} as const

export type VoiceTiming = { -readonly [K in keyof typeof VOICE_TIMING]: number }

export type VoiceErrorReason =
	| "micBlocked"
	| "micInUse"
	| "micNotFound"
	| "connectionLost"
	| "signedOut"
	| "notEntitled"
	| "rateLimited"
	/** The household's voice minutes for the month (and any pack) are used up. */
	| "outOfMinutes"
	| "unknown"

/** Fragments take ". Tap to retry." in the bar; full sentences say their own next step. */
export const VOICE_ERROR_COPY: Record<VoiceErrorReason, string> = {
	micBlocked: "Allow microphone",
	micInUse: "Another app is using the mic",
	connectionLost: "Lost connection",
	unknown: "Voice didn't start",
	micNotFound: "No microphone found.",
	signedOut: "Sign in to use voice.",
	notEntitled: "Voice isn't enabled for this household yet.",
	rateLimited: "Voice is busy right now. Try again in a minute.",
	outOfMinutes: "You're out of voice minutes.",
}

/**
 * A refused `startLiveSession`, as the person reads it. `engine_realtime` (the deployment still
 * runs the legacy engine) reads as not enabled: the web never ships that engine.
 */
export function startError(code: string | undefined): VoiceErrorReason {
	switch (code) {
		case "rate_limited":
			return "rateLimited"
		case "quota_exceeded":
			return "outOfMinutes"
		case "not_entitled":
		case "in_app_agent_disabled":
		case "agent_disabled":
		case "s2s_disabled":
		case "engine_realtime":
			return "notEntitled"
		case "consent_required":
			return "micBlocked"
		case "signed_out":
		case "unauthenticated":
			return "signedOut"
		default:
			return "unknown"
	}
}

/** Failures a silent rebuild must not retry: retrying cannot fix them. */
export function isTerminal(reason: VoiceErrorReason): boolean {
	return reason !== "connectionLost" && reason !== "unknown"
}

export type VoiceTurn = "idle" | "listening" | "committing" | "executing" | "speaking"

/** Speaking beats everything; then the person's words; then the work in flight. */
export function deriveTurn(input: {
	speaking: boolean
	awaitingAnswer: boolean
	/** Milliseconds since the last input delta; Infinity when none. */
	sinceInputMs: number
	workInFlight: boolean
	timing?: Pick<VoiceTiming, "committingGap" | "committingGiveUp" | "listeningFresh">
}): VoiceTurn {
	const t = input.timing ?? VOICE_TIMING
	if (input.speaking) return "speaking"
	const gap = input.sinceInputMs
	if (input.awaitingAnswer && gap >= t.committingGap && gap < t.committingGiveUp)
		return "committing"
	if (gap < t.listeningFresh) return "listening"
	if (input.workInFlight) return "executing"
	return "idle"
}

export type VoiceConnection =
	| { state: "idle" }
	| { state: "requestingMic" }
	| { state: "connecting" }
	| { state: "live" }
	| { state: "error"; reason: VoiceErrorReason }

export type VoicePhase =
	| { kind: "connecting" }
	| { kind: "reconnecting" }
	| { kind: "listening"; words: string }
	| { kind: "working" }
	| { kind: "speaking"; text: string }
	| { kind: "silenced" }
	| { kind: "endingSoon" }
	| { kind: "lost" }
	| { kind: "failed"; reason: VoiceErrorReason }

/** What the live bar shows (native LiveVoiceBarPhase.resolve); null when no call is up. */
export function voicePhase(input: {
	connection: VoiceConnection
	turn: VoiceTurn
	silenced: boolean
	reconnecting: boolean
	quietWarning: boolean
	words: string
	reply: string | null
}): VoicePhase | null {
	const { connection } = input
	switch (connection.state) {
		case "idle":
			return null
		case "requestingMic":
		case "connecting":
			return { kind: input.reconnecting ? "reconnecting" : "connecting" }
		case "error":
			return connection.reason === "connectionLost"
				? { kind: "lost" }
				: { kind: "failed", reason: connection.reason }
		default:
			break
	}
	switch (input.turn) {
		case "idle":
		case "listening":
			// The warning replaces the resting line only, never the person's words.
			if (input.quietWarning && !input.words.trim()) return { kind: "endingSoon" }
			if (input.silenced) return { kind: "silenced" }
			return { kind: "listening", words: input.words }
		case "committing":
		case "executing":
			return { kind: "working" }
		default:
			return input.silenced ? { kind: "silenced" } : { kind: "speaking", text: input.reply ?? "" }
	}
}

/** The bar's one line of text. */
export function phaseLine(phase: VoicePhase, microphonePermission?: PermissionState): string {
	switch (phase.kind) {
		case "connecting":
			return "Connecting…"
		case "reconnecting":
			return "Reconnecting…"
		case "listening":
			return phase.words.trim() || "Listening…"
		case "working":
			return "Working on it…"
		case "speaking":
			return phase.text || "Buna is talking"
		case "silenced":
			return "Buna stopped. Listening…"
		case "endingSoon":
			return "Voice ends soon."
		case "lost":
			return "Lost connection. Tap to retry."
		default: {
			if (phase.reason === "micBlocked" && microphonePermission === "denied")
				return "Buna can't hear you. Allow the microphone for this site in your browser."
			const message = VOICE_ERROR_COPY[phase.reason]
			if (message.endsWith(".")) return message
			return phaseRetries(phase, microphonePermission) ? `${message}. Tap to retry.` : `${message}.`
		}
	}
}

/** A failed or lost call is retried by tapping the bar. */
export const phaseRetries = (phase: VoicePhase, microphonePermission?: PermissionState) =>
	phase.kind === "lost" ||
	(phase.kind === "failed" && (phase.reason !== "micBlocked" || microphonePermission !== "denied"))
