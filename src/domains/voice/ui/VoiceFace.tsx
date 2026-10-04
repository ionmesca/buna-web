// The "+" circle while a call is up (native FloatingGlassBar+Tabs, OrbReading): the waveform riding
// the mic level, resting bars while connecting, a comet circling while Buna works, and a red glyph
// when the call failed. No colour change between listening and speaking: the reply capsule carries
// the words. Reduced motion: the still waveform glyph and a level dot. Decorative: the circle's
// button owns the name ("Voice is live, open Chat").
import { useRef } from "react"
import { Icon } from "@/design-system/icons/Icon"
import { useReducedMotion } from "@/design-system/motion"
import { useVoiceStatus } from "../actions/status"
import { voiceLevel } from "../room"
import { useCanvasLoop } from "./canvas"
import { drawBars, drawComet, drawLevelDot } from "./face-art"
import { CONNECTING_DELAY_MS, type FaceReading, faceReading, failedGlyph } from "./readings"
import { useDelayedFlag } from "./use-delayed-flag"

export interface VoiceFaceViewProps {
	size: number
	reading: FaceReading
	/** For a failed face: which glyph. */
	glyph?: "settings" | "retry" | "exclamation"
	/** Reads the live level each frame. */
	level?: () => number
}

/** The face itself, driven by props (stories and tests). */
export function VoiceFaceView({
	size,
	reading,
	glyph = "retry",
	level = () => 0,
}: VoiceFaceViewProps) {
	const ref = useRef<HTMLCanvasElement>(null)
	const still = useReducedMotion()
	const drawn = reading !== "rest" && reading !== "failed"
	useCanvasLoop(
		ref,
		(frame) => {
			if (still) {
				if (reading === "working") drawComet(frame)
				drawLevelDot(
					frame,
					level(),
					frame.width / 2,
					frame.height / 2 + Math.min(14, frame.height * 0.32),
				)
				return
			}
			drawBars(frame, reading, level())
			if (reading === "working") drawComet(frame)
		},
		{ running: drawn, still },
	)
	if (reading === "rest") return <Icon name="add" size="lg" />
	if (reading === "failed") return <Icon name={glyph} size="md" className="text-status-error" />
	return (
		<span
			aria-hidden="true"
			data-voice-face={reading}
			className="relative grid place-items-center"
			style={{ width: size, height: size }}
		>
			<canvas ref={ref} className="absolute inset-0 size-full" />
			{still ? <Icon name="voice" size="md" className="text-voice-activity-1" /> : null}
		</span>
	)
}

/** The shell's VoiceFace slot: the live face for the current call. */
export function VoiceFace({ size }: { size: number }) {
	const status = useVoiceStatus()
	const connectingShown = useDelayedFlag(status.state === "connecting", CONNECTING_DELAY_MS)
	const reading = faceReading(status, connectingShown)
	const phase = status.state === "live" || status.state === "error" ? status.phase : null
	return (
		<VoiceFaceView
			size={size}
			reading={reading}
			level={voiceLevel}
			{...(phase ? { glyph: failedGlyph(phase) } : {})}
		/>
	)
}
