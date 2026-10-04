// Voice's one mount in the signed-in frame (the shell's VoiceHost slot): binds the call controller
// to the backend runtime, asks for consent when a start needs it, and shows the reply capsule off
// Chat. Everything here loads with the voice room, never in the first chunk.
import { useEffect, useState } from "react"
import { useRunAction } from "@/actions"
import { useBackend } from "@/backend"
import type { VoiceAdapters } from "@/backend/voice-live"
import { useVoiceSurface, type VoiceSurface } from "../actions/status"
import type { VoiceTiming } from "../machine"
import { acceptConsentAndStart, bindVoice, declineConsent, dismissNotice } from "../room"
import { ConsentSheet } from "./ConsentSheet"
import { type CapsuleContent, ReplyCapsuleView } from "./ReplyCapsule"
import { problemOf } from "./readings"
import { useDelayedFlag } from "./use-delayed-flag"

/** The capsule stays this long after Buna stops talking (native ShellCoordinator). */
export const REPLY_LINGER_MS = 2000

export interface VoiceHostProps {
	/** Chat is on screen: the pill is there, so the capsule stands down. */
	chatOnScreen: boolean
	/** The "+" sheet is open: the capsule steps aside. */
	plusOpen: boolean
	/** Tests and stories: the fake voice pair and quicker timings. */
	adapters?: VoiceAdapters
	timing?: Partial<VoiceTiming>
}

function isTouch(): boolean {
	return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
}

/** What the capsule shows now, given the surface and whether the last reply still lingers. */
function capsuleFor(surface: VoiceSurface, lingering: boolean): CapsuleContent | null {
	const { status } = surface
	if (status.state === "unavailable") return { kind: "problem", text: status.reason, retry: false }
	if (status.state === "error") {
		const problem = problemOf(status.phase)
		return problem ? { kind: "problem", ...problem } : null
	}
	const speaking = status.state === "live" && status.phase.kind === "speaking"
	if ((speaking || lingering) && surface.reply) return { kind: "reply", text: surface.reply }
	if (surface.notice) return { kind: "notice", text: surface.notice }
	return null
}

function useLingeringReply(surface: VoiceSurface): boolean {
	const speaking = surface.status.state === "live" && surface.status.phase.kind === "speaking"
	const [spoke, setSpoke] = useState(false)
	useEffect(() => {
		if (speaking) setSpoke(true)
	}, [speaking])
	const expired = useDelayedFlag(spoke && !speaking, REPLY_LINGER_MS)
	useEffect(() => {
		if (expired) setSpoke(false)
	}, [expired])
	return spoke && !speaking
}

export function VoiceHost({ chatOnScreen, plusOpen, adapters, timing }: VoiceHostProps) {
	const runtime = useBackend()
	const surface = useVoiceSurface()
	const openAsk = useRunAction("open_ask")
	const talk = useRunAction("talk_to_buna")
	const end = useRunAction("end_voice")
	const lingering = useLingeringReply(surface)
	useEffect(() => {
		let unbind: (() => void) | undefined
		let gone = false
		void bindVoice(runtime, {
			touch: isTouch(),
			...(adapters ? { adapters } : {}),
			...(timing ? { timing } : {}),
		}).then((done) => {
			if (gone) done()
			else unbind = done
		})
		return () => {
			gone = true
			unbind?.()
		}
	}, [runtime, adapters, timing])
	const content = chatOnScreen || plusOpen ? null : capsuleFor(surface, lingering)
	return (
		<>
			<ConsentSheet
				open={surface.consentRequested}
				onAccept={() => acceptConsentAndStart(Date.now())}
				onDecline={declineConsent}
			/>
			{content ? (
				<ReplyCapsuleView
					content={content}
					onOpenChat={() => void openAsk.run({ open: true })}
					onRetry={() => void talk.run({})}
					onDismiss={() => (content.kind === "notice" ? dismissNotice() : void end.run({}))}
				/>
			) : null}
		</>
	)
}
