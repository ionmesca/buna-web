// What is at the bottom of Cook (native bottomControls): the timers of this step and those that run, and
// the way on. On a phone it floats over the steps, the timers as wide as the screen, then Ask, Back and Next
// for a hand that holds a spoon; on a desktop it is the foot of the card, where Ask only shows when the
// ingredients, which have its field at their foot, don't stand beside the steps. A live call docks
// its face at the leading edge of Next's row, so opening the call's controls moves nothing. On the last
// step Next becomes the finish ("I cooked it", "Rice done", "We ate it"): one capsule whose width
// changes on the snappy spring while its words crossfade, from Next or from scrolling (motion plan
// MOT-27; none for a key or reduced motion).
import { AnimatePresence, MotionConfig, motion } from "motion/react"
import { type MouseEvent, type ReactNode, type Ref, useRef } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon } from "@/design-system/icons/Icon"
import { spring, useReducedMotion } from "@/design-system/motion"
import { Button } from "@/design-system/primitives/button"
import { TimerDock, type TimerDockProps } from "./TimerDock"

const PLACE = cn(
	"pointer-events-none absolute inset-x-lg bottom-[max(var(--spacing-lg),env(safe-area-inset-bottom))] z-[7] flex flex-col gap-sm",
	"desktop:pointer-events-auto desktop:static desktop:shrink-0 desktop:flex-row desktop:flex-wrap desktop:items-center desktop:gap-md desktop:px-lg desktop:pt-md desktop:pb-lg",
)

export interface CookStackProps {
	stackRef: Ref<HTMLDivElement>
	/** Absent between dishes: the handoff shows the timers. */
	dock: TimerDockProps | undefined
	/** The call's face, while one is up. */
	voice?: ReactNode
	first: boolean
	last: boolean
	finishLabel: string
	/** The finish is being written; a second press waits for it. */
	finishing: boolean
	desktop: boolean
	instant: boolean
	onNext: () => void
	onBack: () => void
	/** A question about the step on screen. Absent where Buna can't be asked, or has its field elsewhere. */
	onAsk?: () => void
	onFinish: () => void
}

export function CookStack(props: CookStackProps) {
	const { stackRef, dock, voice, desktop, first, last, onBack, onAsk } = props
	return (
		<div ref={stackRef} className={PLACE}>
			{desktop ? voice : null}
			{dock ? <TimerDock {...dock} /> : null}
			<div className="flex min-w-0 max-w-full items-center gap-sm *:pointer-events-auto desktop:ml-auto">
				{desktop ? null : voice}
				{onAsk ? (
					<Button
						className={cn("h-14 desktop:h-12", voice && !desktop ? "w-14 px-0" : "gap-sm px-lg")}
						aria-label="Ask about this step"
						aria-haspopup="dialog"
						aria-keyshortcuts="A"
						onClick={onAsk}
					>
						<Icon name="chatDots" size="md" />
						{voice && !desktop ? null : (
							<span className={last ? "max-[359px]:hidden" : undefined}>Ask</span>
						)}
					</Button>
				) : null}
				{first ? null : (
					<IconButton
						icon="chevronLeft"
						aria-label="Back"
						register="round"
						glyph="md"
						className="size-14 desktop:size-12"
						onClick={onBack}
					/>
				)}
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
	const { last, finishLabel, finishing, instant } = props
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
					"inline-flex h-14 min-w-0 flex-1 items-center justify-center overflow-hidden whitespace-nowrap rounded-capsule px-xl text-row-title desktop:h-12 desktop:flex-initial",
					"transition-[background-color,scale] duration-(--dur-selection) ease-out active:scale-(--press-scale) motion-reduce:duration-(--dur-press)",
					"bg-action-affirmative text-ink-on-solid hover:bg-action-affirmative-hover desktop:min-w-42",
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
						{last ? null : <Icon name="chevronRight" size="sm" />}
					</motion.span>
				</AnimatePresence>
			</motion.button>
		</MotionConfig>
	)
}
