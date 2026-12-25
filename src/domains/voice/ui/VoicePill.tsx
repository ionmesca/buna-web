// The voice pill, shown only in Chat while a call is up (native VoiceModeAskPill, ask-pill.md):
// one line (your words in italics, cut from the start; the reply as it plays; the reading), the
// mute or stop control, and the ✕ that ends the call. Tap the line while Buna talks to silence it;
// tap a lost or failed line to try again. The glow is one canvas; reduced motion holds it still
// and shows the level as a dot.
import { useRef } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon } from "@/design-system/icons/Icon"
import { useReducedMotion } from "@/design-system/motion"
import type { VoiceStatus } from "../actions/status"
import { useVoiceStatus } from "../actions/status"
import type { VoicePhase } from "../machine"
import { voiceLevel } from "../room"
import { useCanvasLoop } from "./canvas"
import { drawLevelDot } from "./face-art"
import { drawPillGlow, type GlowMood } from "./pill-art"
import { CONNECTING_DELAY_MS, pillLine, readingAnnouncement } from "./readings"
import { useDelayedFlag } from "./use-delayed-flag"

const TONE = {
	primary: "text-label-primary",
	secondary: "text-label-secondary",
	warning: "text-warning-ink",
	error: "text-error-ink",
} as const

/** Under reduced motion the level is a dot at the pill's leading inset (16 px, the glow's stand-in);
 *  the line then starts a gutter later, so the dot never touches the first letter. */
const DOT_X = 16

function moodOf(phase: VoicePhase): GlowMood {
	if (phase.kind === "endingSoon") return "quiet"
	if (phase.kind === "working") return "working"
	if (phase.kind === "lost" || phase.kind === "failed") return "off"
	return "live"
}

/** The ✕ in its ring (native x-circle): ends the call. */
function EndButton({ onEnd }: { onEnd(): void }) {
	return (
		<button
			type="button"
			aria-label="End voice session"
			onClick={onEnd}
			className="grid size-(--touch-target) shrink-0 cursor-pointer place-items-center rounded-full text-label-primary transition-[scale] duration-(--dur-press) ease-out active:scale-(--press-scale-chrome)"
		>
			<span className="grid size-7 place-items-center rounded-full border-2 border-current">
				<Icon name="close" size="xs" />
			</span>
		</button>
	)
}

const TAP_DESCRIPTION = {
	silence: "Silences Buna. Voice stays on.",
	retry: "Tries again",
	plan: "Opens Settings",
} as const

export interface VoicePillViewProps {
	phase: VoicePhase
	/** Mute shows only while the connection is live. */
	live: boolean
	muted: boolean
	level?: () => number
	/** The first 400 ms of a start: the pill is there, the words are not yet. */
	lineHidden?: boolean
	onSilence(): void
	onRetry(): void
	/** Out of voice minutes: Settings › Plan, on what helps. */
	onPlan(): void
	onToggleMute(): void
	onEnd(): void
	className?: string
}

export function VoicePillView(props: VoicePillViewProps) {
	const { phase, live, muted, level = () => 0 } = props
	const line = pillLine(phase)
	const still = useReducedMotion()
	const ref = useRef<HTMLCanvasElement>(null)
	const mood = moodOf(phase)
	useCanvasLoop(
		ref,
		(frame) => {
			drawPillGlow(frame, mood, still ? 0 : level())
			if (still && live) drawLevelDot(frame, level(), DOT_X, frame.height / 2)
		},
		{ running: true, still },
	)
	const speaking = phase.kind === "speaking"
	const words = (
		<span
			className={cn(
				"block truncate text-body",
				TONE[line.tone],
				props.lineHidden && "invisible",
				line.ownWords && "italic [direction:rtl] text-left",
			)}
		>
			{line.ownWords ? <bdi dir="ltr">{line.text}</bdi> : line.text}
		</span>
	)
	return (
		<div
			data-voice-pill={phase.kind}
			className={cn(
				"material-chrome relative isolate flex h-(--chrome-height) min-w-0 items-center gap-xs rounded-capsule pr-xs",
				// The gutter is kept for the whole call, so the line does not jump when the dot appears.
				still ? "pl-[calc(var(--spacing-lg)+var(--spacing-md))]" : "pl-lg",
				"[box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)]",
				props.className,
			)}
		>
			<canvas ref={ref} className="pointer-events-none absolute inset-0 -z-10 size-full" />
			<span className="sr-only" aria-live="polite">
				{readingAnnouncement(phase)}
			</span>
			{line.tap ? (
				<button
					type="button"
					onClick={
						line.tap === "silence"
							? props.onSilence
							: line.tap === "plan"
								? props.onPlan
								: props.onRetry
					}
					aria-description={TAP_DESCRIPTION[line.tap]}
					className="min-w-0 flex-1 cursor-pointer rounded-chip py-xs text-left outline-offset-2"
				>
					{words}
				</button>
			) : (
				<span className="min-w-0 flex-1">{words}</span>
			)}
			{speaking ? (
				<IconButton
					icon="stop"
					aria-label="Stop Buna talking"
					register="chrome"
					onClick={props.onSilence}
				/>
			) : live ? (
				<IconButton
					icon={muted ? "microphoneOff" : "microphone"}
					aria-label={muted ? "Unmute microphone" : "Mute microphone"}
					active={muted}
					register="chrome"
					onClick={props.onToggleMute}
				/>
			) : null}
			<EndButton onEnd={props.onEnd} />
		</div>
	)
}

function phaseOf(status: VoiceStatus): VoicePhase | null {
	switch (status.state) {
		case "live":
		case "error":
			return status.phase
		case "connecting":
			return { kind: status.reconnecting ? "reconnecting" : "connecting" }
		case "unavailable":
			return { kind: "failed", reason: "notEntitled" }
		default:
			return null
	}
}

/** For Chat (S8): the pill for the current call, or nothing when no call is up. */
export function VoicePill({ className }: { className?: string }) {
	const status = useVoiceStatus()
	const connectingShown = useDelayedFlag(status.state === "connecting", CONNECTING_DELAY_MS)
	const silence = useRunAction("silence_voice")
	const talk = useRunAction("talk_to_buna")
	const mute = useRunAction("mute_voice")
	const end = useRunAction("end_voice")
	const plan = useRunAction("open_settings_section")
	const phase = phaseOf(status)
	if (!phase) return null
	const live = status.state === "live"
	const muted = live && status.muted
	return (
		<VoicePillView
			phase={phase}
			live={live}
			muted={muted}
			level={voiceLevel}
			lineHidden={status.state === "connecting" && !connectingShown}
			onSilence={() => void silence.run({})}
			onRetry={() => void talk.run({})}
			onPlan={() => {
				// The failure is read: it doesn't follow the person onto the Plan page.
				void end.run({})
				void plan.run({ section: "plan", limit: "voice" })
			}}
			onToggleMute={() => void mute.run({ muted: !muted })}
			onEnd={() => void end.run({})}
			{...(className ? { className } : {})}
		/>
	)
}
