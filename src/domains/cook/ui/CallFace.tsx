// A live call in Cook (native CookVoiceFace, on every state of the cover): beside Next while
// cooking, between dishes with the timers, and in the corner of Done and of a recipe that cannot be
// cooked. Finishing a recipe never ends a call for the person, so its Mute and End stay in reach.
import type { ReactNode } from "react"
import { useVoiceStatus, VoiceDock } from "@/domains/voice"

/** The call's face, or nothing when no call is up. */
export function useCallFace(): ReactNode {
	const { state } = useVoiceStatus()
	return state === "connecting" || state === "live" || state === "error" ? <VoiceDock /> : null
}

export function CallCorner() {
	const face = useCallFace()
	if (!face) return null
	return (
		<div className="fixed bottom-[max(25px,env(safe-area-inset-bottom))] left-xl z-10 desktop:absolute desktop:bottom-xl desktop:left-xl">
			{face}
		</div>
	)
}
