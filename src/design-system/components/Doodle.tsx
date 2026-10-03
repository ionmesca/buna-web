// A kitchen drawing (art/doodles.art.ts) in a 120 box. Still by default. With `draw` it draws
// itself on once like a pen (art/doodle-pen.ts): one line at a time on the draw curve, then the
// colour blocks stamp in when the outline closes. Never pass `draw` inside a scrolling list or
// grid; only a screen's single hero drawing animates. Reduced motion: a 150 ms fade, no pen.
// Decorative: hidden from assistive tech, the screen's words carry the meaning.
import type { CSSProperties } from "react"
import { penSchedule } from "../art/doodle-pen"
import { DOODLES, type DoodleName } from "../art/doodles.art"
import { useDrawOn } from "../art/draw-on"
import { cn } from "../cn"
import { useReducedMotion } from "../motion"

export type { DoodleName }

export interface DoodleProps {
	name: DoodleName
	/** `quiet` (empty screens): every line in the secondary label colour, no blocks, never green.
	 * `colour` (on a plate or tag photo): the drawing's own inks, with its colour blocks. */
	look?: "quiet" | "colour"
	/** Draw on once after mount. Off by default. */
	draw?: boolean
	/** Line width in the 120 box: 3.4 suits 96 px and up; pass more for small drawings. */
	lineWidth?: number
	/** Milliseconds before the pen starts. */
	delay?: number
	className?: string
}

/** The pen only fires on a fresh render; a still drawing has no transitions at all. */
function lineStyle(
	pen: boolean,
	drawn: boolean,
	start = 0,
	duration = 0,
): CSSProperties | undefined {
	if (!pen) return undefined
	return {
		strokeDasharray: "1 2",
		strokeDashoffset: drawn ? 0 : 1.002,
		transition: `stroke-dashoffset ${duration}ms var(--ease-draw) ${start}ms`,
	}
}

function blockStyle(pen: boolean, drawn: boolean, at: number): CSSProperties | undefined {
	if (!pen) return undefined
	return {
		opacity: drawn ? 1 : 0,
		transform: drawn ? "none" : "scale(0.96)",
		transformBox: "fill-box",
		transformOrigin: "center",
		transition: `opacity var(--dur-color) var(--ease-enter) ${at}ms, transform var(--dur-color) var(--ease-enter) ${at}ms`,
	}
}

export function Doodle({
	name,
	look = "quiet",
	draw = false,
	lineWidth = 3.4,
	delay = 0,
	className,
}: DoodleProps) {
	const art = DOODLES[name]
	const reduce = useReducedMotion()
	const pen = draw && !reduce
	const fade = draw && reduce
	const drawn = useDrawOn(draw)
	if (!art) return null
	const schedule = penSchedule(
		art.lines.map((line) => line.length),
		delay,
	)
	const colour = look === "colour"
	const fadeStyle: CSSProperties | undefined = fade
		? { opacity: drawn ? 1 : 0, transition: `opacity var(--dur-press) var(--ease-out) ${delay}ms` }
		: undefined
	return (
		<svg
			viewBox="0 0 120 120"
			className={cn("block aspect-square", !colour && "text-label-secondary", className)}
			style={fadeStyle}
			aria-hidden
			focusable="false"
			data-doodle={name}
		>
			{colour &&
				art.blocks.map((block) => (
					<path
						key={block.d}
						d={block.d}
						fill={block.ink}
						style={blockStyle(pen, drawn, schedule.outlineClosed)}
					/>
				))}
			{art.lines.map((line, i) => (
				<path
					key={line.d}
					d={line.d}
					pathLength={1}
					fill="none"
					stroke={colour ? line.ink : "currentColor"}
					strokeWidth={lineWidth}
					strokeLinecap="round"
					strokeLinejoin="round"
					style={lineStyle(pen, drawn, schedule.starts[i], schedule.durations[i])}
				/>
			))}
		</svg>
	)
}
