// The b as a timer's stopwatch (native BunaStopwatch). Its top is the button: up while time runs,
// pressed while it is paused. The line in its belly is the time that is left, and a tick ends it. The
// colours are the states': beige waits, blue runs, yellow is paused, green is done. Decorative: the
// chip around it says the state and the time.
import type { CSSProperties } from "react"
import { BUNA_B, BUNA_BELLY, BUNA_STOPWATCH } from "../art/buna-mark.art"
import { cn } from "../cn"
import { BunaTick } from "./BunaTick"

export type StopwatchState = "waiting" | "running" | "paused" | "done"

export interface BunaStopwatchProps {
	/** Its height in CSS pixels. */
	height: number
	state: StopwatchState
	/** How much time is left, 0 to 1. Read while it runs or is paused. */
	left?: number
	className?: string
}

const INK: Record<StopwatchState, string> = {
	waiting: "text-resting",
	running: "text-status-attention",
	paused: "text-status-warning",
	done: "text-brand",
}

export function BunaStopwatch({ height, state, left = 1, className }: BunaStopwatchProps) {
	const { cx, cy, small } = BUNA_BELLY
	const { radius, line } = height < small.below ? small : BUNA_BELLY
	const ring = { cx, cy, r: radius, fill: "none", strokeWidth: line } as const
	const [liftX, liftY] = BUNA_STOPWATCH.lift
	const timed = state === "running" || state === "paused"
	return (
		<svg
			viewBox={BUNA_B.viewBox}
			height={height}
			width={(height * BUNA_B.width) / BUNA_B.height}
			overflow="visible"
			className={cn(
				"buna-stopwatch inline-block shrink-0 fill-current stroke-ink-on-solid",
				INK[state],
				className,
			)}
			data-state={state}
			style={{ "--lift-x": `${liftX}px`, "--lift-y": `${liftY}px` } as CSSProperties}
			aria-hidden="true"
			focusable="false"
		>
			<g stroke="none">
				<path d={BUNA_STOPWATCH.body} />
				<path d={BUNA_STOPWATCH.top} className="buna-top" />
				<path d={BUNA_B.path} className="buna-whole" />
			</g>
			{timed ? (
				<>
					<circle {...ring} opacity={0.24} />
					<circle
						{...ring}
						pathLength={360}
						strokeLinecap="round"
						strokeDasharray="360 360"
						strokeDashoffset={-360 * (1 - left)}
						transform={`rotate(-90 ${cx} ${cy})`}
					/>
				</>
			) : null}
			{state === "paused" ? (
				<path
					d={`M${cx - 6.4} ${cy - 7.5}v15M${cx + 6.4} ${cy - 7.5}v15`}
					className="stroke-ink-on-bright"
					strokeWidth={6.4}
					strokeLinecap="round"
				/>
			) : null}
			{state === "done" ? <BunaTick /> : null}
		</svg>
	)
}
