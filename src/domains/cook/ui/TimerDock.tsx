// The timer dock beside Next (native CookTimerDock): running and finished timers of every dish, then
// the current step's Start chips. A started chip travels to its running slot (300 ms snappy, none
// for a key). Waiting, a chip is its length and Start, with its name too when the step holds several.
// Started, it says what it is for over the time that is left, Pause takes Start's place, and the rest of
// it opens Add 1 minute and Stop timer; a finished one keeps its name over "Done", pulses once if it
// ended in view, and clears on a tap. A started one wears the b as its stopwatch, its stem just out of the chip: blue
// while it runs, yellow while it is paused, green when it is done. Digits change once a
// second with no animation. On a phone the chips stand one under another, whatever their widths, and
// on a desktop in a row.
import { AnimatePresence, MotionConfig, motion, useIsPresent } from "motion/react"
import { type Ref, useEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { BunaStopwatch } from "@/design-system/components/BunaStopwatch"
import { Icon } from "@/design-system/icons/Icon"
import { prefersReducedMotion, spring, useReducedMotion } from "@/design-system/motion"
import { HoldOpen } from "@/design-system/presence"
import { formatDurationRange } from "@/lib/duration"
import { shownTimerNames } from "@/lib/timer-name"
import { type CookTimer, timerStep, timerView } from "../machine"
import type { StepTimer } from "../rules"
import { Kbd } from "./Kbd"
import { TimerMenu } from "./TimerMenu"
import { useNow } from "./useNow"

export interface TimerDockProps {
	timers: CookTimer[]
	/** The dish on screen; its Start chips become its running timers. */
	dishKey: string
	startable: StepTimer[]
	/** The step holds several timers, so the waiting ones say which is which. */
	nameStartable: boolean
	desktop: boolean
	/** The last move came from a key: nothing travels. */
	instant: boolean
	pulse: { ids: string[]; at: number }
	className?: string
	onStart: (timer: StepTimer) => void
	onPause: (id: string) => void
	onResume: (id: string) => void
	onAddMinute: (id: string) => void
	onStop: (id: string) => void
	onClear: (id: string) => void
	/** A timer's menu has closed: if its chip is not there to take the focus, Cook gives it a place. */
	onFocusLost: () => void
}

const CHIP =
	"pointer-events-auto relative inline-flex h-12 align-top max-w-full items-center gap-sm whitespace-nowrap rounded-capsule px-md text-subtitle-strong tabular transition-[background-color,color,scale] duration-(--dur-cross-off) ease-out active:scale-(--press-scale)"
const ON_CARD = "bg-card text-label-primary shadow-[var(--shadow-hairline),var(--shadow-detached)]"
const RUNNING =
	"bg-attention-surface text-attention-ink shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-status-attention)_25%,transparent)]"
const PAUSED =
	"bg-tip-surface text-warning-ink shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-status-warning)_25%,transparent)]"
const DONE =
	"bg-success-surface text-success-ink shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-status-success)_25%,transparent)]"

/** The part of a started chip that opens its options, or clears it. */
const PART = "inline-flex h-12 min-w-0 items-center gap-sm rounded-capsule pl-md"

/** The b's belly stands level with the words, which leaves its stem just out of the chip. */
const CLOCK = { height: 42, className: "-my-3 -ml-1.5 -translate-y-[11.6%]" }

/** A started timer: what it is for, and under it how long. */
function Words({ name, children }: { name: string | undefined; children: string }) {
	return (
		<span className="flex min-w-0 flex-col text-left">
			<span className="max-w-[22ch] truncate text-caption font-normal text-label-primary">
				{name}
			</span>
			<span>{children}</span>
		</span>
	)
}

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
						"relative flex min-w-0 max-w-full flex-wrap gap-x-sm gap-y-md",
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
									className={cn(CHIP, "hover-wash pr-1.5", ON_CARD)}
								>
									<Icon name="timer" size="sm" className="text-label-secondary" />
									<span className="flex min-w-0 flex-col text-left">
										{props.nameStartable ? (
											<span className="max-w-[22ch] truncate text-caption font-normal text-label-secondary">
												{shown.get(timer.label)}
											</span>
										) : null}
										<span>{lengthOf(timer)}</span>
									</span>
									<span className="inline-flex h-9 items-center gap-sm rounded-capsule bg-action-affirmative px-md text-ink-on-solid">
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
						step={timerStep(timer, props.dishKey)}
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
			className="min-w-0 max-w-full list-none max-desktop:not-last:basis-full"
		>
			{children}
		</motion.li>
	)
}

type ChipProps = TimerDockProps & {
	timer: CookTimer
	/** Its name on one line; the whole one is spoken and heads its menu. */
	shown: string | undefined
	now: number
	open: string | null
	setOpen: (id: string | null) => void
}

function RunningChip(chip: ChipProps) {
	const { timer, shown, now, desktop, pulse, onClear, onPause, onResume, open, setOpen } = chip
	const view = timerView(timer, now)
	const step = timerStep(timer, chip.dishKey)
	const name = `${timer.label} timer${step ? `, step ${step}` : ""}`
	const ref = useRef<HTMLDivElement>(null)
	// biome-ignore lint/correctness/useExhaustiveDependencies: one pulse per ending seen in view
	useEffect(() => {
		if (!pulse.ids.includes(timer.id) || prefersReducedMotion()) return
		ref.current?.animate([{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], {
			duration: 400,
			easing: "ease-out",
		})
	}, [pulse.at])
	return (
		<div ref={ref} className={cn(CHIP, "px-0", view.done ? DONE : view.paused ? PAUSED : RUNNING)}>
			{view.done ? (
				<button
					type="button"
					onClick={() => onClear(timer.id)}
					aria-label={`${name} done. Clear it`}
					className={cn(PART, "pr-lg")}
				>
					<BunaStopwatch {...CLOCK} state="done" />
					<Words name={shown}>Done</Words>
				</button>
			) : (
				<>
					<button
						type="button"
						aria-label={`${name},${view.paused ? " paused," : ""} ${view.clock} left`}
						aria-haspopup={desktop ? "menu" : "dialog"}
						aria-expanded={open === timer.id}
						onClick={() => setOpen(timer.id)}
						className={PART}
					>
						<BunaStopwatch
							{...CLOCK}
							state={view.paused ? "paused" : "running"}
							left={Math.min(1, view.remaining / timer.seconds)}
						/>
						<Words name={shown}>{view.clock}</Words>
					</button>
					<button
						type="button"
						aria-label={`${view.paused ? "Resume" : "Pause"} ${name}`}
						onClick={() => (view.paused ? onResume : onPause)(timer.id)}
						className="group grid h-12 shrink-0 place-items-center rounded-capsule pr-1.5 pl-sm"
					>
						<span className="grid size-9 place-items-center rounded-capsule bg-current/12 transition-colors duration-(--dur-press) group-hover:bg-current/20">
							<Icon name={view.paused ? "play" : "pause"} size="sm" />
						</span>
					</button>
				</>
			)}
		</div>
	)
}
