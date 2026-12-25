// The call's face where the app's own chrome is hidden: Cook, between dishes and Done (native
// CookVoiceFace). A live microphone must always show, and must be muted or ended without leaving
// the recipe. One capsule: the same face the + circle wears; a tap slides Mute and End out of it,
// and they tuck away by themselves after 4 s, so the hands-busy screen does not fill with controls.
// They stay while a pointer or the keyboard is on them.
import { useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { useVoiceStatus } from "../actions/status"
import { voiceLevel } from "../room"
import { CONNECTING_DELAY_MS, type FaceReading, faceReading, failedGlyph } from "./readings"
import { useDelayedFlag } from "./use-delayed-flag"
import { VoiceFaceView, type VoiceFaceViewProps } from "./VoiceFace"

const FACE = 46
const TUCK_MS = 4000

export interface VoiceDockViewProps {
	reading: FaceReading
	glyph?: VoiceFaceViewProps["glyph"]
	level?: () => number
	/** Mute shows only while the microphone is open. */
	live: boolean
	muted: boolean
	/** Stories: the controls already out. */
	startsOpen?: boolean
	onToggleMute(): void
	onEnd(): void
}

export function VoiceDockView(props: VoiceDockViewProps) {
	const { reading, live, muted } = props
	const [open, setOpen] = useState(props.startsOpen ?? false)
	const ref = useRef<HTMLDivElement>(null)
	useEffect(() => {
		if (!open || props.startsOpen) return
		const tuck = setInterval(() => {
			const inUse = ref.current?.matches(":has(:focus-visible)") || pointerOn(ref.current)
			if (!inUse) setOpen(false)
		}, TUCK_MS)
		return () => clearInterval(tuck)
	}, [open, props.startsOpen])
	const state =
		reading === "failed" ? "Voice needs attention" : muted ? "Microphone off" : "Voice is live"
	return (
		<div
			ref={ref}
			data-voice-dock={reading}
			className="material-chrome inline-flex h-(--chrome-height) shrink-0 items-center rounded-capsule p-[5px] shadow-[var(--shadow-detached),var(--shadow-hairline),var(--shadow-top-light)]"
		>
			<button
				type="button"
				aria-label="Voice controls"
				aria-description={state}
				aria-expanded={open}
				onClick={() => setOpen(!open)}
				className="hover-wash press-scale grid size-[46px] shrink-0 place-items-center rounded-full"
			>
				<VoiceFaceView
					size={FACE}
					reading={reading}
					{...(props.glyph ? { glyph: props.glyph } : {})}
					{...(props.level ? { level: props.level } : {})}
				/>
			</button>
			<div
				inert={!open}
				className={cn(
					"grid transition-[grid-template-columns,opacity] duration-(--dur-snappy-morph) ease-snappy motion-reduce:duration-(--dur-press)",
					open ? "grid-cols-[1fr]" : "grid-cols-[0fr] opacity-0",
				)}
			>
				<div className="flex min-w-0 overflow-hidden">
					{live ? (
						<IconButton
							icon={muted ? "microphoneOff" : "microphone"}
							aria-label={muted ? "Unmute microphone" : "Mute microphone"}
							active={muted}
							register="chrome"
							onClick={props.onToggleMute}
						/>
					) : null}
					<IconButton
						icon="close"
						aria-label="End voice session"
						register="chrome"
						className="text-label-primary"
						onClick={props.onEnd}
					/>
				</div>
			</div>
		</div>
	)
}

/** A mouse resting on it. A finger leaves `:hover` behind after a tap, so touch never counts. */
const pointerOn = (el: Element | null) =>
	window.matchMedia("(hover: hover)").matches && el?.matches(":hover")

/** The current call, or nothing when none is up. */
export function VoiceDock() {
	const status = useVoiceStatus()
	const connectingShown = useDelayedFlag(status.state === "connecting", CONNECTING_DELAY_MS)
	const mute = useRunAction("mute_voice")
	const end = useRunAction("end_voice")
	const reading = faceReading(status, connectingShown)
	if (reading === "rest") return null
	const live = status.state === "live"
	const muted = live && status.muted
	return (
		<VoiceDockView
			reading={reading}
			level={voiceLevel}
			live={live}
			muted={muted}
			{...(status.state === "error" ? { glyph: failedGlyph(status.phase) } : {})}
			onToggleMute={() => void mute.run({ muted: !muted })}
			onEnd={() => void end.run({})}
		/>
	)
}
