// What floats at the bottom of Cook (native bottomControls): the timers and Next, on one row while
// they fit and the timers above it when they do not. A live call docks its face at the leading edge of
// Next's row; on a phone the timers then keep a row of their own, so opening the call's controls
// moves nothing. On the last step Next becomes the finish pill ("I cooked it",
// "Rice done", "We ate it"): one capsule whose width and fill change on the snappy spring while its
// words crossfade, from Next or from scrolling (motion plan MOT-27; none for a key or reduced motion).
import { AnimatePresence, MotionConfig, motion } from "motion/react"
import { type MouseEvent, type ReactNode, type Ref, useRef } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { spring, useReducedMotion } from "@/design-system/motion"
import { Kbd } from "./Kbd"
import { TimerDock, type TimerDockProps } from "./TimerDock"

/** Where the stack floats, in Cook and between dishes. */
export const STACK_PLACE = cn(
	"absolute inset-x-xl bottom-[max(25px,env(safe-area-inset-bottom))]",
	"desktop:inset-x-auto desktop:bottom-xxl desktop:left-1/2 desktop:w-[min(720px,calc(100%-48px))] desktop:-translate-x-1/2",
)
/** Its rows: what fits shares one, the last item keeps the trailing edge. */
export const STACK_ROWS = "pointer-events-none flex flex-wrap items-center gap-x-md gap-y-[10px]"

export interface CookStackProps {
	stackRef: Ref<HTMLDivElement>
	/** Absent between dishes: the handoff shows the timers. */
	dock: TimerDockProps | undefined
	/** The call's face, while one is up. */
	voice?: ReactNode
	last: boolean
	finishLabel: string
	/** The finish is being written; a second press waits for it. */
	finishing: boolean
	desktop: boolean
	instant: boolean
	onNext: () => void
	onFinish: () => void
}

export function CookStack(props: CookStackProps) {
	const { stackRef, dock, voice, desktop } = props
	const ownRow = voice && !desktop ? "basis-full" : undefined
	// Without the call's face the timers are items of these rows themselves, so the last one stands
	// beside Next: a named timer is wide, and two on a phone would otherwise make three rows.
	const inRows = ownRow ?? "max-desktop:contents"
	return (
		<div ref={stackRef} className={cn(STACK_PLACE, STACK_ROWS, "z-[7]")}>
			{desktop && voice ? <div className="pointer-events-auto">{voice}</div> : null}
			{dock ? <TimerDock {...dock} className={inRows} /> : null}
			<div
				className={cn(
					"ml-auto flex min-w-0 max-w-full items-center justify-between gap-md [&>*]:pointer-events-auto",
					ownRow,
				)}
			>
				{desktop ? null : voice}
				<NextButton {...props} />
			</div>
		</div>
	)
}

/** The finish words with the last one always whole: "Slow-cooked Sicilian aub… done". */
function FinishWords({ children }: { children: string }) {
	const cut = children.lastIndexOf(" ")
	return (
		<span className="flex min-w-0 whitespace-pre">
			<span className="truncate">{children.slice(0, cut)}</span>
			<span>{children.slice(cut)}</span>
		</span>
	)
}

/** Presses this close together are one gesture. */
const DOUBLE_TAP_MS = 500

/**
 * On the last step Next turns into the finish under the finger, so a second tap on Next, or a held
 * Enter, never finishes the cook: that takes a press of its own.
 */
function usePress({ last, onNext, onFinish }: CookStackProps) {
	const before = useRef(Number.NEGATIVE_INFINITY)
	return (event: MouseEvent) => {
		const again = event.timeStamp - before.current < DOUBLE_TAP_MS
		before.current = event.timeStamp
		if (!last) onNext()
		else if (!again) onFinish()
	}
}

function NextButton(props: CookStackProps) {
	const { last, finishLabel, finishing, desktop, instant } = props
	const onPress = usePress(props)
	const reduced = useReducedMotion()
	return (
		<MotionConfig
			reducedMotion="user"
			transition={instant ? { duration: 0 } : spring("snappy-selection")}
		>
			<motion.button
				layout={!reduced}
				type="button"
				onClick={onPress}
				// The finish pill's words are its name ("I cooked it", "Rice done"), so speech
				// can say what it sees; Next's name only adds a word.
				aria-label={last ? undefined : "Next step"}
				aria-busy={last && finishing ? true : undefined}
				aria-disabled={last && finishing ? true : undefined}
				className={cn(
					"inline-flex h-12 min-w-0 items-center justify-center overflow-hidden whitespace-nowrap rounded-capsule text-row-title desktop:h-11",
					"transition-[background-color,color,scale] duration-(--dur-selection) ease-out active:scale-(--press-scale) motion-reduce:duration-(--dur-press)",
					last
						? "bg-action-affirmative pr-xl pl-lg text-ink-on-solid shadow-detached hover:bg-action-affirmative-hover"
						: "hover-wash bg-card pr-lg pl-xl text-label-primary shadow-[var(--shadow-hairline),var(--shadow-detached)]",
				)}
			>
				<AnimatePresence mode="popLayout" initial={false}>
					<motion.span
						key={last ? finishLabel : "next"}
						layout="position"
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={{ duration: instant ? 0 : 0.2 }}
						className="inline-flex min-w-0 items-center gap-sm"
					>
						{last ? <Icon name="check" size="sm" /> : null}
						{last ? <FinishWords>{finishLabel}</FinishWords> : "Next"}
						{!last && desktop ? <Kbd>→</Kbd> : null}
						{!last && !desktop ? <Icon name="chevronRight" size="sm" /> : null}
					</motion.span>
				</AnimatePresence>
			</motion.button>
		</MotionConfig>
	)
}
