// What the shell reads about a call without loading the voice room: the "+" circle's live face, the
// Chat pill and the + sheet ask whether a call is up. The controller (lazy) publishes here.
import { useSyncExternalStore } from "react"
import type { VoicePhase, VoiceTurn } from "../machine"

export type VoiceStatus =
	| { state: "idle" }
	| { state: "connecting"; reconnecting: boolean }
	| { state: "live"; muted: boolean; turn: VoiceTurn; phase: VoicePhase }
	| { state: "ending" }
	| { state: "unavailable"; reason: string }
	| { state: "error"; phase: VoicePhase }

export interface VoiceSurface {
	status: VoiceStatus
	/** The consent sheet is waiting for the person (any start path asked for it). */
	consentRequested: boolean
	/** Buna's reply as far as it has played, then whole once it finished on its own. */
	reply: string | null
	/** A one-line note about a call that ended by itself (the page went to the background). */
	notice: string | null
}

const IDLE: VoiceSurface = {
	status: { state: "idle" },
	consentRequested: false,
	reply: null,
	notice: null,
}

const same = (a: VoiceSurface, b: VoiceSurface) =>
	(Object.keys(a) as Array<keyof VoiceSurface>).every((key) => a[key] === b[key])

let current = IDLE
const listeners = new Set<() => void>()

export const voiceSurface = {
	get: (): VoiceSurface => current,
	set(next: Partial<VoiceSurface>) {
		const merged = { ...current, ...next }
		if (same(merged, current)) return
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
