// The b as a timer's clock (native BunaStopwatch). Before the start and once the time is up it is
// simply the b. While time runs its top pops up like the button of a stopwatch and the line in its
// belly runs down. Decorative: the chip around it says the time.
import type { CSSProperties } from "react"
import { BUNA_B, BUNA_BELLY, BUNA_STOPWATCH } from "../art/buna-mark.art"
import { cn } from "../cn"

export interface BunaStopwatchProps {
	/** Its height in CSS pixels. */
	height: number
	/** How much time is left, 0 to 1. None before the start and once the time is up. */
	left?: number
	/** The colour comes from the text colour; the line is drawn in the ground's (`stroke-*`). */
	className?: string
}

export function BunaStopwatch({ height, left, className }: BunaStopwatchProps) {
	const { cx, cy, small } = BUNA_BELLY
	const { radius, line } = height < small.below ? small : BUNA_BELLY
	const running = left !== undefined
	const ring = { cx, cy, r: radius, fill: "none", strokeWidth: line } as const
	const [liftX, liftY] = BUNA_STOPWATCH.lift
	return (
		<svg
			viewBox={BUNA_B.viewBox}
			height={height}
			width={(height * BUNA_B.width) / BUNA_B.height}
			overflow="visible"
			className={cn("inline-block shrink-0", className)}
			aria-hidden="true"
			focusable="false"
		>
			{running ? (
				<>
					<path d={BUNA_STOPWATCH.body} fill="currentColor" stroke="none" />
					<path
						d={BUNA_STOPWATCH.top}
						fill="currentColor"
						stroke="none"
						className="buna-top"
						style={{ "--lift-x": `${liftX}px`, "--lift-y": `${liftY}px` } as CSSProperties}
					/>
					<circle {...ring} opacity={0.24} />
					<circle
						{...ring}
						pathLength={360}
						strokeLinecap="round"
						strokeDasharray="360 360"
						transform={`rotate(-90 ${cx} ${cy})`}
						className="buna-left"
						style={{ strokeDashoffset: -360 * (1 - left) }}
					/>
				</>
			) : (
				<path d={BUNA_B.path} fill="currentColor" stroke="none" />
			)}
		</svg>
	)
}
