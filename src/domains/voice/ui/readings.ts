// What each voice surface shows for a status (native OrbReading, LiveVoiceBarPhase, AskPillState).
// Pure: no React, no DOM.
import type { VoiceStatus } from "../actions/status"
import {
	phaseLine,
	phaseRetries,
	VOICE_ERROR_COPY,
	type VoiceErrorReason,
	type VoicePhase,
} from "../machine"

/** The "+" circle's face. "rest" is the plain "+": nothing worth showing yet. */
export type FaceReading = "rest" | "connecting" | "listening" | "working" | "speaking" | "failed"

/** "Connecting" shows only after this long, so a quick start never flashes it. */
export const CONNECTING_DELAY_MS = 400

export function faceReading(status: VoiceStatus, connectingShown: boolean): FaceReading {
	switch (status.state) {
		case "connecting":
			return connectingShown ? "connecting" : "rest"
		case "live":
			return livePhaseReading(status.phase)
		case "error":
			return "failed"
		default:
			return "rest"
	}
}

function livePhaseReading(phase: VoicePhase): FaceReading {
	switch (phase.kind) {
		case "connecting":
		case "reconnecting":
			return "connecting"
		case "working":
			return "working"
		case "speaking":
			return "speaking"
		case "lost":
		case "failed":
			return "failed"
		default:
			return "listening"
	}
}

/** Trying again can help unless the household has no voice, no minutes left, or nobody is signed in. */
export function retryHelps(reason: VoiceErrorReason): boolean {
	return reason !== "notEntitled" && reason !== "signedOut" && reason !== "outOfMinutes"
}

/** A failed face's glyph: settings for the microphone, retry when trying again helps, else a mark. */
export function failedGlyph(phase: VoicePhase): "settings" | "retry" | "exclamation" {
	if (phase.kind === "lost") return "retry"
	if (phase.kind !== "failed") return "exclamation"
	if (phase.reason === "micBlocked") return "settings"
	return retryHelps(phase.reason) ? "retry" : "exclamation"
}

/** The pill's one line, and how it reads. */
export interface PillLine {
	text: string
	/** The person's own words: italic, and cut from the start so the newest words stay. */
	ownWords: boolean
	tone: "primary" | "secondary" | "warning" | "error"
	/** What a tap on the line does. */
	tap: "silence" | "retry" | "plan" | null
}

export function pillLine(phase: VoicePhase): PillLine {
	const text = phaseLine(phase)
	switch (phase.kind) {
		case "listening":
			return { text, ownWords: phase.words.length > 0, tone: "primary", tap: null }
		case "speaking":
			return { text, ownWords: false, tone: "primary", tap: "silence" }
		case "endingSoon":
			return { text, ownWords: false, tone: "warning", tap: null }
		case "lost":
			return { text, ownWords: false, tone: "error", tap: "retry" }
		case "failed":
			return {
				text,
				ownWords: false,
				tone: "error",
				tap:
					phase.reason === "outOfMinutes"
						? "plan"
						: phaseRetries(phase) && retryHelps(phase.reason)
							? "retry"
							: null,
			}
		default:
			return { text, ownWords: false, tone: "secondary", tap: null }
	}
}

/** Announced once per reading change (never the words themselves, which change too often). */
export function readingAnnouncement(phase: VoicePhase): string {
	switch (phase.kind) {
		case "listening":
			return "Listening"
		case "working":
			return "Working on it"
		case "speaking":
			return "Buna is talking"
		case "silenced":
			return "Buna stopped. Listening"
		case "endingSoon":
			return "Quiet for a while. Voice ends soon."
		default:
			return phaseLine(phase)
	}
}

/** Off Chat, a failure reads as its plain message; the capsule's door says what to do. */
export function problemOf(
	phase: VoicePhase,
	microphonePermission?: PermissionState,
): { text: string; retry: boolean; plan?: true } | null {
	if (phase.kind === "lost") return { text: VOICE_ERROR_COPY.connectionLost, retry: true }
	if (phase.kind !== "failed") return null
	return {
		text:
			phase.reason === "micBlocked" && microphonePermission === "denied"
				? phaseLine(phase, microphonePermission)
				: VOICE_ERROR_COPY[phase.reason],
		retry: phaseRetries(phase, microphonePermission) && retryHelps(phase.reason),
		...(phase.reason === "outOfMinutes" ? { plan: true as const } : {}),
	}
}
