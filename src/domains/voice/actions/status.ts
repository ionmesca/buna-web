// What the shell reads about a call without loading the voice room: the "+" circle's live face, the
// Chat pill and the + sheet ask whether a call is up. The controller (lazy) publishes here.
import { useSyncExternalStore } from "react"
import type { VoicePhase, VoiceTurn } from "../machine"

export type VoiceStatus =
	| { state: "idle" }
	| { state: "connecting"; reconnecting: boolean }
	| { state: "live"; muted: boolean; level: number; turn: VoiceTurn; phase: VoicePhase }
	| { state: "ending" }
	| { state: "unavailable"; reason: string }
	| { state: "error"; phase: VoicePhase }

/** The consent sheet is waiting for the person (any start path asked for it). */
export interface VoiceSurface {
	status: VoiceStatus
	consentRequested: boolean
}

const IDLE: VoiceSurface = { status: { state: "idle" }, consentRequested: false }

let current = IDLE
const listeners = new Set<() => void>()

export const voiceSurface = {
	get: (): VoiceSurface => current,
	set(next: Partial<VoiceSurface>) {
		const merged = { ...current, ...next }
		if (merged.status === current.status && merged.consentRequested === current.consentRequested)
			return
		current = merged
		for (const listener of [...listeners]) listener()
	},
	subscribe(listener: () => void) {
		listeners.add(listener)
		return () => listeners.delete(listener)
	},
	/** Tests only: back to no call. */
	reset() {
		current = IDLE
		for (const listener of [...listeners]) listener()
	},
}

export function useVoiceSurface(): VoiceSurface {
	return useSyncExternalStore(voiceSurface.subscribe, voiceSurface.get, voiceSurface.get)
}

export function useVoiceStatus(): VoiceStatus {
	return useVoiceSurface().status
}
