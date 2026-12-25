// The timer dock above Next (native CookTimerDock, recipe-proto v1 .ck-dock): running and finished
// timers of every dish, then the current step's Start chips. A started chip travels to its running
// slot (300 ms snappy, none for a key); a running chip shows its own name and m:ss and opens Add 1
// minute and Stop timer; a finished one reads Done, pulses once if it ended in view, and clears on
// a tap. Digits change once a second with no animation.
import { AnimatePresence, MotionConfig, motion } from "motion/react"
import { type Ref, useEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { prefersReducedMotion, spring, useReducedMotion } from "@/design-system/motion"
import { HoldOpen } from "@/design-system/presence"
import { formatDuration } from "@/lib/duration"
import { type CookTimer, timerView } from "../machine"
import type { StepTimer } from "../rules"
import { Kbd } from "./Kbd"
import { TimerOptions } from "./TimerOptions"
import { useNow } from "./useNow"

export interface TimerDockProps {
	timers: CookTimer[]
	/** The dish on screen; its Start chips become its running timers. */
	dishKey: string
	startable: StepTimer[]
	desktop: boolean
	/** The last move came from a key: nothing travels. */
	instant: boolean
	pulse: { ids: string[]; at: number }
	onStart: (timer: StepTimer) => void
	onAddMinute: (id: string) => void
	onStop: (id: string) => void
	onClear: (id: string) => void
}

const CHIP =
	"relative inline-flex shrink-0 items-center whitespace-nowrap rounded-capsule font-semibold tabular transition-[background-color,color,scale] duration-(--dur-cross-off) ease-out active:scale-(--press-scale)"
/**
 * A chip alone on the phone is recipe-proto v1's roomy one (48 px, 17 pt). Two or more on the
 * phone take native's compact chip (CookTimerDock: 44 pt high, 15 pt words, 12 pt sides), the
 * desktop's size, so two timers sit side by side; a third wraps to a second row, never off screen.
 */
const SIZE = {
	roomy: {
		chip: "h-12 gap-[10px] text-row-title desktop:h-11 desktop:text-subtitle-strong",
		sides: "px-lg",
		start: "pr-1.5 pl-[14px]",
		go: "h-9 px-[14px] desktop:h-8",
	},
	compact: {
		chip: "h-11 gap-sm text-subtitle-strong",
		sides: "px-md",
		start: "pr-1.5 pl-md",
		go: "h-8 px-md",
	},
} as const
type Size = (typeof SIZE)[keyof typeof SIZE]
const ON_CARD = "bg-card text-label-primary shadow-[var(--shadow-hairline),var(--shadow-detached)]"
const RUNNING =
	"bg-attention-surface text-attention-ink shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-status-attention)_25%,transparent)]"
const DONE =
	"bg-success-surface text-success-ink shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-status-success)_25%,transparent)]"

export function TimerDock(props: TimerDockProps) {
	const { timers, startable, desktop, instant } = props
	const now = useNow(timers.map((t) => t.endsAt))
	const [open, setOpen] = useState<string | null>(null)
	const openTimer = timers.find((t) => t.id === open && !timerView(t, now).done)
	const size = !desktop && timers.length + startable.length > 1 ? SIZE.compact : SIZE.roomy
	return (
		<MotionConfig
			reducedMotion="user"
			transition={instant ? { duration: 0 } : spring("snappy-selection")}
		>
			{timers.length || startable.length ? (
				<ul
					aria-label="Timers"
					className={cn(
						"no-scrollbar relative -m-0.5 flex gap-sm p-0.5",
						desktop ? "overflow-x-auto" : "flex-wrap",
					)}
				>
					<AnimatePresence initial={false} mode="popLayout">
						{timers.map((timer) => (
							<Slot key={timer.id} layoutId={timer.id}>
								<RunningChip
									{...props}
									timer={timer}
									now={now}
									open={open}
									setOpen={setOpen}
									size={size}
								/>
							</Slot>
						))}
						{startable.map((timer, i) => (
							<Slot key={timer.id} layoutId={`${props.dishKey}/${timer.id}`} rise>
								<button
									type="button"
									onClick={() => props.onStart(timer)}
									aria-label={`Start ${timer.label} timer, ${formatDuration(timer.seconds / 60)}`}
									className={cn(CHIP, size.chip, ON_CARD, size.start)}
								>
									<Icon name="timer" size="md" />
									<span>{formatDuration(timer.seconds / 60)}</span>
									<span
										className={cn(
											"inline-flex items-center gap-sm rounded-capsule bg-action-affirmative text-ink-on-solid",
											size.go,
										)}
									>
										Start{desktop && i === 0 ? <Kbd onSolid>T</Kbd> : null}
									</span>
								</button>
							</Slot>
						))}
					</AnimatePresence>
				</ul>
			) : null}
			<HoldOpen value={!desktop && openTimer}>
				{(timer) => (
					<TimerOptions.Sheet timer={timer} now={now} onClose={() => setOpen(null)} {...props} />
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
	return (
		<motion.li
			ref={ref}
			layout={reduced ? false : "position"}
			layoutId={reduced ? undefined : layoutId}
			initial={rise && !reduced ? { opacity: 0, y: 6 } : { opacity: 0 }}
			animate={{ opacity: 1, y: 0 }}
			exit={{ opacity: 0, transition: { duration: 0.15 } }}
			className="list-none"
		>
			{children}
		</motion.li>
	)
}

type ChipProps = TimerDockProps & {
	timer: CookTimer
	now: number
	open: string | null
	setOpen: (id: string | null) => void
	size: Size
}

function RunningChip(chip: ChipProps) {
	const { timer, now, desktop, pulse, onClear, open, setOpen, size, ...rest } = chip
	const view = timerView(timer, now)
	const ref = useRef<HTMLButtonElement>(null)
	// biome-ignore lint/correctness/useExhaustiveDependencies: one pulse per ending seen in view
	useEffect(() => {
		if (!pulse.ids.includes(timer.id) || prefersReducedMotion()) return
		ref.current?.animate([{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], {
			duration: 400,
			easing: "ease-out",
		})
	}, [pulse.at])
	if (view.done)
		return (
			<button
				ref={ref}
				type="button"
				onClick={() => onClear(timer.id)}
				aria-label={`${timer.label} timer done. Clear it`}
				className={cn(CHIP, size.chip, size.sides, DONE)}
			>
				<Icon name="check" size="md" />
				<span className="max-w-[9ch] truncate text-label-primary desktop:max-w-[16ch]">
					{timer.label}
				</span>
				<span>Done</span>
			</button>
		)
	const face = (
		<>
			<Icon name="timer" size="md" />
			<span className="max-w-[9ch] truncate desktop:max-w-[16ch]">{timer.label}</span>
			<span className="inline-block min-w-[3.4ch]">{view.clock}</span>
		</>
	)
	const label = `${timer.label} timer, step ${timer.stepIndex + 1}, ${view.clock} left`
	const props = { timer, now, desktop, pulse, onClear, ...rest }
	if (desktop)
		return (
			<TimerOptions.Popover
				{...props}
				open={open === timer.id}
				onOpenChange={(o) => setOpen(o ? timer.id : null)}
			>
				<button
					ref={ref}
					type="button"
					aria-label={label}
					className={cn(CHIP, size.chip, size.sides, RUNNING)}
				>
					{face}
				</button>
			</TimerOptions.Popover>
		)
	return (
		<button
			ref={ref}
			type="button"
			aria-label={label}
			aria-haspopup="dialog"
			aria-expanded={open === timer.id}
			onClick={() => setOpen(timer.id)}
			className={cn(CHIP, size.chip, size.sides, RUNNING)}
		>
			{face}
		</button>
	)
}
