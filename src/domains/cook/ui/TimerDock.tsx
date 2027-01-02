// The timers over Next (native CookTimerDock): running and finished ones of every dish, then the current
// step's Start chips. A started chip travels to its running slot (300 ms snappy, none for a key).
// Waiting, a chip is its length and Start, with its name too when the step holds several. Started, it says
// what it is for over the time left, wears the b as its stopwatch, and the rest of it opens Add 1 minute and
// Stop timer; finished, it says "Done", pulses once if it ended in view, and clears on a tap.
import { AnimatePresence, MotionConfig, motion, useIsPresent } from "motion/react"
import { type Ref, useState } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { spring, useReducedMotion } from "@/design-system/motion"
import { HoldOpen } from "@/design-system/presence"
import { formatDurationRange } from "@/lib/duration"
import { shownTimerNames } from "@/lib/timer-name"
import { timerView } from "../machine"
import type { StepTimer } from "../rules"
import { Kbd } from "./Kbd"
import { RunningChip, timerPlace } from "./RunningChip"
import { TimerMenu } from "./TimerMenu"
import { CHIP, type TimerDockProps } from "./timer-dock"
import { useNow } from "./useNow"

export type { TimerDockProps }

const ON_CARD = "bg-card text-label-primary shadow-[var(--shadow-hairline),var(--shadow-detached)]"

const lengthOf = (timer: StepTimer) => formatDurationRange(timer.fromMinutes, timer.seconds / 60)

export function TimerDock(props: TimerDockProps) {
	const { timers, startable, desktop, instant } = props
	const now = useNow(timers.filter((t) => t.pausedAt === undefined).map((t) => t.endsAt))
	const [open, setOpen] = useState<string | null>(null)
	const shown = shownTimerNames([...timers, ...startable].map((t) => t.label))
	const openTimer = timers.find((t) => t.id === open && !timerView(t, now).done)
	return (
		<MotionConfig
			reducedMotion="user"
			transition={instant ? { duration: 0 } : spring("snappy-selection")}
		>
			{timers.length || startable.length ? (
				<ul
					aria-label="Timers"
					className={cn(
						"relative grid min-w-0 max-w-full gap-sm desktop:flex desktop:flex-wrap desktop:gap-y-md",
						timers.length + startable.length > 2 && "grid-cols-2",
						props.className,
					)}
				>
					<AnimatePresence initial={false} mode="popLayout">
						{timers.map((timer) => (
							<Slot key={timer.id} layoutId={timer.id}>
								<RunningChip
									{...props}
									timer={timer}
									shown={shown.get(timer.label)}
									now={now}
									open={open}
									setOpen={setOpen}
								/>
							</Slot>
						))}
						{startable.map((timer, i) => (
							<Slot key={timer.id} layoutId={`${props.dishKey}/${timer.id}`} rise>
								<button
									type="button"
									onClick={() => props.onStart(timer)}
									aria-label={`Start ${timer.label} timer, ${lengthOf(timer)}`}
									className={cn(
										CHIP,
										"hover-wash pr-sm pl-lg desktop:pr-1.5 desktop:pl-md",
										ON_CARD,
									)}
								>
									<Icon name="timer" size={desktop ? "sm" : "lg"} />
									<span className="flex min-w-0 flex-1 flex-col text-left">
										{props.nameStartable ? (
											<span className="max-w-[22ch] truncate text-caption font-normal text-label-secondary">
												{shown.get(timer.label)}
											</span>
										) : null}
										<span>{lengthOf(timer)}</span>
									</span>
									<span className="inline-flex h-12 items-center gap-sm rounded-capsule bg-action-affirmative px-lg text-ink-on-solid desktop:h-9 desktop:px-md">
										Start{desktop && i === 0 ? <Kbd onSolid>T</Kbd> : null}
									</span>
								</button>
							</Slot>
						))}
					</AnimatePresence>
				</ul>
			) : null}
			<HoldOpen value={openTimer}>
				{(timer) => (
					<TimerMenu
						timer={timer}
						now={now}
						place={timerPlace(timer, props)}
						onClose={() => setOpen(null)}
						{...props}
					/>
				)}
			</HoldOpen>
		</MotionConfig>
	)
}

/**
 * A dock place: enters with a small rise (200 ms), leaves by fading (150 ms). With reduced motion
 * nothing travels or rises (MotionConfig's "user" setting still let the shared layout move in a
 * reduced-motion run): places fade, and that is all. The ref is AnimatePresence's: popLayout
 * measures a leaving place through it and lifts it out of the row (against the relative list), so
 * the others take their places at once instead of after the fade.
 */
function Slot(props: {
	layoutId: string
	rise?: boolean
	children: React.ReactNode
	ref?: Ref<HTMLLIElement>
}) {
	const { layoutId, rise, children, ref } = props
	const reduced = useReducedMotion()
	const here = useIsPresent()
	return (
		<motion.li
			ref={ref}
			inert={!here}
			layout={reduced ? false : "position"}
			layoutId={reduced ? undefined : layoutId}
			initial={rise && !reduced ? { opacity: 0, y: 6 } : { opacity: 0 }}
			animate={{ opacity: 1, y: 0 }}
			exit={{ opacity: 0, transition: { duration: 0.15 } }}
			className="min-w-0 max-w-full list-none"
		>
			{children}
		</motion.li>
	)
}
