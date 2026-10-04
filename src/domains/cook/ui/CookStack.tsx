// What floats at the bottom of Cook (recipe-proto v1 .ck-stack): the timer dock, then Next on the
// trailing edge. On the last step Next becomes the finish pill ("I cooked it", "Rice done", "We
// ate it"): one capsule whose width and fill change on the snappy spring while its words
// crossfade, from Next or from scrolling (motion plan MOT-27; none for a key or reduced motion).
import { AnimatePresence, MotionConfig, motion } from "motion/react"
import type { Ref } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { spring, useReducedMotion } from "@/design-system/motion"
import { Kbd } from "./Kbd"
import { TimerDock, type TimerDockProps } from "./TimerDock"

export interface CookStackProps {
	stackRef: Ref<HTMLDivElement>
	/** Absent between dishes: the handoff shows the timers. */
	dock: TimerDockProps | undefined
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
	const { stackRef, dock, last, finishLabel, finishing, desktop, instant, onNext, onFinish } = props
	const reduced = useReducedMotion()
	return (
		<div
			ref={stackRef}
			className={cn(
				"pointer-events-none absolute z-[7] flex flex-col gap-[10px] [&>*]:pointer-events-auto",
				desktop
					? "bottom-xxl left-1/2 w-[min(720px,calc(100%-48px))] -translate-x-1/2"
					: "inset-x-xl bottom-[max(25px,env(safe-area-inset-bottom))]",
			)}
		>
			{dock ? <TimerDock {...dock} /> : null}
			<div className="pointer-events-none flex h-14 items-center justify-end">
				<MotionConfig
					reducedMotion="user"
					transition={instant ? { duration: 0 } : spring("snappy-selection")}
				>
					<motion.button
						layout={!reduced}
						type="button"
						onClick={last ? onFinish : onNext}
						// The finish pill's words are its name ("I cooked it", "Rice done"), so speech
						// can say what it sees; Next's name only adds a word.
						aria-label={last ? undefined : "Next step"}
						aria-busy={last && finishing ? true : undefined}
						aria-disabled={last && finishing ? true : undefined}
						className={cn(
							"pointer-events-auto inline-flex items-center justify-center overflow-hidden whitespace-nowrap rounded-capsule font-semibold",
							"transition-[background-color,color,scale] duration-(--dur-selection) ease-out active:scale-(--press-scale) motion-reduce:duration-(--dur-press)",
							"h-[52px] text-[calc(var(--type-unit)*1.1875)] desktop:h-[46px] desktop:text-[length:var(--text-body)]",
							last
								? "bg-action-affirmative pr-xxl pl-xl text-ink-on-solid shadow-[var(--shadow-detached)] hover:bg-action-affirmative-hover"
								: "bg-card pr-xl pl-xxl text-label-primary shadow-[var(--shadow-hairline),var(--shadow-detached)]",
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
								className="inline-flex items-center gap-[10px]"
							>
								{last ? <Icon name="check" size="md" /> : null}
								{last ? finishLabel : "Next"}
								{!last && desktop ? <Kbd>→</Kbd> : null}
								{!last && !desktop ? <Icon name="chevronRight" size="md" /> : null}
							</motion.span>
						</AnimatePresence>
					</motion.button>
				</MotionConfig>
			</div>
		</div>
	)
}
