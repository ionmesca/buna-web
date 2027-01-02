// A started timer on the dock: what it is for over the time left, the b as its stopwatch, and Pause. The rest
// of it opens its options; finished, it says "Done", pulses once if it ended in view, and clears on a tap.
import { type MouseEvent, useEffect, useRef } from "react"
import { cn } from "@/design-system/cn"
import { BunaStopwatch } from "@/design-system/components/BunaStopwatch"
import { Icon } from "@/design-system/icons/Icon"
import { prefersReducedMotion } from "@/design-system/motion"
import { type CookTimer, timerStep, timerView } from "../machine"
import { placeInWords, placeOf } from "../parts"
import { CHIP, type TimerDockProps } from "./timer-dock"

const RUNNING =
	"bg-attention-surface text-attention-ink shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-status-attention)_25%,transparent)]"
const PAUSED =
	"bg-tip-surface text-warning-ink shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-status-warning)_25%,transparent)]"
const DONE =
	"bg-success-surface text-success-ink shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-status-success)_25%,transparent)]"

/** The part of a started chip that opens its options, or clears it. */
const PART =
	"flex h-full min-w-0 flex-1 items-center gap-sm rounded-capsule pl-lg text-left desktop:pl-md"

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

/** The second tap of a double tap comes within this. */
const DOUBLE_TAP_MS = 500

/** Pause comes up under the finger that pressed Start, so a second tap of that press is not for it. */
function usePause({ timer, onPause, onResume }: ChipProps) {
	const came = useRef(Number.POSITIVE_INFINITY)
	useEffect(() => {
		came.current = performance.now()
	}, [])
	return (event: MouseEvent) => {
		if (timer.pausedAt !== undefined) onResume(timer.id)
		else if (event.timeStamp - came.current > DOUBLE_TAP_MS) onPause(timer.id)
	}
}

/** Where a timer of this dish was started. */
export const timerPlace = (timer: CookTimer, { dishKey, steps }: TimerDockProps) => {
	const step = timerStep(timer, dishKey)
	return step === undefined ? undefined : placeOf(steps, step)
}

type ChipProps = TimerDockProps & {
	timer: CookTimer
	/** Its name on one line; the whole one is spoken and heads its menu. */
	shown: string | undefined
	now: number
	open: string | null
	setOpen: (id: string | null) => void
}

export function RunningChip(chip: ChipProps) {
	const { timer, shown, now, desktop, pulse, onClear, open, setOpen } = chip
	const view = timerView(timer, now)
	const place = timerPlace(timer, chip)
	const name = `${timer.label} timer${place ? `, ${placeInWords(place)}` : ""}`
	const ref = useRef<HTMLDivElement>(null)
	const onPress = usePause(chip)
	// biome-ignore lint/correctness/useExhaustiveDependencies: one pulse per ending seen in view
	useEffect(() => {
		if (!pulse.ids.includes(timer.id) || prefersReducedMotion()) return
		ref.current?.animate([{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], {
			duration: 400,
			easing: "ease-out",
		})
	}, [pulse.at])
	return (
		<div ref={ref} className={cn(CHIP, "gap-0", view.done ? DONE : view.paused ? PAUSED : RUNNING)}>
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
						onClick={onPress}
						className="group grid h-full shrink-0 place-items-center rounded-capsule pr-sm pl-sm desktop:pr-1.5"
					>
						<span className="grid size-12 desktop:size-9 place-items-center rounded-capsule bg-current/12 transition-colors duration-(--dur-press) group-hover:bg-current/20">
							<Icon name={view.paused ? "play" : "pause"} size="sm" />
						</span>
					</button>
				</>
			)}
		</div>
	)
}
