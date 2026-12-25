// Voice's one mount in the signed-in frame (the shell's VoiceHost slot): binds the call controller
// to the backend runtime, ends a call whose person or household changes (use-voice-scope.ts), asks
// for consent when a start needs it, and shows the reply capsule off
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
import { useVoiceScope } from "./use-voice-scope"

/** The capsule stays this long after Buna stops talking (native ShellCoordinator). */
export const REPLY_LINGER_MS = 2000

export interface VoiceHostProps {
	/** Chat is on screen: the pill is there, so the capsule stands down. */
	chatOnScreen: boolean
	/** The "+" sheet is open: the capsule steps aside. */
	plusOpen: boolean
	/** Words a call heard but no request carried, for the chat draft (src/app/slots.ts passes it). */
	onHandBack?(words: string): void
	/** Tests and stories: the fake voice pair and quicker timings. */
	adapters?: VoiceAdapters
	timing?: Partial<VoiceTiming>
}

function isTouch(): boolean {
	return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
}

/** What the capsule shows now, given the surface and whether the last reply still lingers. */
function capsuleFor(
	surface: VoiceSurface,
	lingering: boolean,
	chatOnScreen: boolean,
	microphonePermission?: PermissionState,
): CapsuleContent | null {
	const { status } = surface
	// In Chat the pill carries the reply and any failure. The note about a call that ended by itself
	// has nowhere else to go there: the pill leaves with the call.
	if (chatOnScreen)
		return surface.notice ? { kind: "notice", text: surface.notice, openChat: false } : null
	if (status.state === "unavailable") return { kind: "problem", text: status.reason, retry: false }
	if (status.state === "error") {
		const problem = problemOf(status.phase, microphonePermission)
		return problem ? { kind: "problem", ...problem } : null
	}
	const speaking = status.state === "live" && status.phase.kind === "speaking"
	if ((speaking || lingering) && surface.reply) return { kind: "reply", text: surface.reply }
	if (surface.notice) return { kind: "notice", text: surface.notice, openChat: true }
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

function useMicrophonePermission(blocked: boolean): PermissionState | undefined {
	const [permission, setPermission] = useState<PermissionState>()
	useEffect(() => {
		setPermission(undefined)
		if (!blocked || !navigator.permissions) return
		let cancelled = false
		let status: PermissionStatus | undefined
		const update = () => setPermission(status?.state)
		// Safari may expose Permissions but reject the microphone query: unknown stays retryable.
		void navigator.permissions
			.query({ name: "microphone" })
			.then((answer) => {
				if (cancelled) return
				status = answer
				status.addEventListener("change", update)
				update()
			})
			.catch(() => {})
		return () => {
			cancelled = true
			status?.removeEventListener("change", update)
		}
	}, [blocked])
	return blocked ? permission : undefined
}

export function VoiceHost({
	chatOnScreen,
	plusOpen,
	onHandBack,
	adapters,
	timing,
}: VoiceHostProps) {
	const runtime = useBackend()
	const surface = useVoiceSurface()
	const openAsk = useRunAction("open_ask")
	const talk = useRunAction("talk_to_buna")
	const end = useRunAction("end_voice")
	const plan = useRunAction("open_settings_section")
	const lingering = useLingeringReply(surface)
	const microphonePermission = useMicrophonePermission(
		surface.status.state === "error" &&
			surface.status.phase.kind === "failed" &&
			surface.status.phase.reason === "micBlocked",
	)
	useVoiceScope()
	useEffect(() => {
		// StrictMode mounts, cleans up and mounts again at once: the first binding sees its cancel
		// before it builds anything, so the second one owns the controller.
		const cancel = new AbortController()
		let unbind: (() => void) | undefined
		void bindVoice(
			runtime,
			{
				touch: isTouch(),
				...(onHandBack ? { onHandBack } : {}),
				...(adapters ? { adapters } : {}),
				...(timing ? { timing } : {}),
			},
			cancel.signal,
		).then((done) => {
			if (cancel.signal.aborted) done()
			else unbind = done
		})
		return () => {
			cancel.abort()
			unbind?.()
		}
	}, [runtime, onHandBack, adapters, timing])
	const shown = capsuleFor(surface, lingering, chatOnScreen, microphonePermission)
	const content = plusOpen ? null : shown
	// A failure or a note can land well after the tap that started the call, so it is announced; the
	// reply is not (it plays aloud, and the chat thread keeps it).
	const announcement = shown && shown.kind !== "reply" ? shown.text : ""
	return (
		<>
			<p className="sr-only" role="status">
				{announcement}
			</p>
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
					onPlan={() => {
						// The failure is read: it doesn't follow the person onto the Plan page.
						void end.run({})
						void plan.run({ section: "plan", limit: "voice" })
					}}
					onDismiss={() => (content.kind === "notice" ? dismissNotice() : void end.run({}))}
				/>
			) : null}
		</>
	)
}
