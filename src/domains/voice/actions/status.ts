// What the "+" circle's live face and the shell read about a call (S9 owns; stub by P0.3).
export type VoiceStatus =
	| { state: "idle" }
	| { state: "connecting" }
	| { state: "live"; muted: boolean; level: number }
	| { state: "ending" }
	| { state: "unavailable"; reason: string }

export function useVoiceStatus(): VoiceStatus {
	return { state: "idle" }
}
