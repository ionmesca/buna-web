// Buna's hand: the same pen that writes the B, used for the signature, a word or two at a brand
// moment, and pen marks on things that change (a crossed-off grocery, a cooked meal). Words are
// written stroke by stroke when asked; reduced motion shows them written. Prototype for the logo
// exploration: nothing here is wired to a decision yet.
import type { CSSProperties } from "react"
import { useDrawOn } from "../art/draw-on"
import {
	HAND,
	HAND_X_HEIGHT,
	PEN_MARKS,
	type PenMarkName,
	SIGNATURE,
	SIGNATURE_BOX,
} from "../art/hand"
import { cn } from "../cn"
import { useReducedMotion } from "../motion"

/** Stroke weight as a share of the x-height: the signature's u-n-a, about a quarter. */
const WEIGHT = 0.23
/** The pen's pace, box units per millisecond, and the whole word's bounds. */
const PACE = 0.32
const WHOLE = { min: 450, max: 1600 }
/** Ascender and descender room around the baseline, in x-heights. */
const ABOVE = 2.5
const BELOW = 1.3

interface Stroke {
	d: string
	length: number
	x: number
}

function layout(text: string): { strokes: Stroke[]; width: number } {
	const strokes: Stroke[] = []
	let x = 0
	for (const ch of text) {
		const glyph = HAND[ch] ?? HAND[" "]
		if (!glyph) continue
		const [advance, paths] = glyph
		for (const [d, length] of paths) strokes.push({ d, length, x })
		x += advance
	}
	return { strokes, width: x }
}

/** Delays and durations for strokes written one after the other at the pen's pace. */
function schedule(lengths: number[], delay: number) {
	const total = Math.max(
		lengths.reduce((sum, l) => sum + l, 0),
		1,
	)
	const whole = Math.min(WHOLE.max, Math.max(WHOLE.min, total / PACE))
	let t = delay
	return lengths.map((l) => {
		const duration = (whole * l) / total
		const start = t
		t += duration
		return { start, duration }
	})
}

function inkStyle(
	animate: boolean,
	drawn: boolean,
	start: number,
	duration: number,
): CSSProperties | undefined {
	if (!animate) return undefined
	return {
		strokeDasharray: "1 2",
		strokeDashoffset: drawn ? 0 : 1,
		transition: `stroke-dashoffset ${duration.toFixed(0)}ms linear ${start.toFixed(0)}ms`,
	}
}

interface WriteProps {
	/** Write it on once after mount. Reduced motion shows it written. */
	draw?: boolean
	/** Milliseconds before the pen starts. */
	delay?: number
	className?: string
}

export interface HandwrittenProps extends WriteProps {
	text: string
	/** The x-height in CSS pixels. Default: 0.5em, so it sits with the text around it. */
	xHeight?: number
}

/** A word in Buna's hand. The text stays readable to assistive tech and search. */
export function Handwritten({
	text,
	xHeight,
	draw = false,
	delay = 0,
	className,
}: HandwrittenProps) {
	const reduce = useReducedMotion()
	const animate = draw && !reduce
	const drawn = useDrawOn(animate)
	const { strokes, width } = layout(text)
	const times = schedule(
		strokes.map((s) => s.length),
		delay,
	)
	const top = -ABOVE * HAND_X_HEIGHT
	const height = (ABOVE + BELOW) * HAND_X_HEIGHT
	const pad = HAND_X_HEIGHT * 0.4
	const scale = xHeight ? xHeight / HAND_X_HEIGHT : undefined
	return (
		<span className={cn("relative inline-block align-baseline", className)}>
			<span className="sr-only">{text}</span>
			<svg
				viewBox={`${-pad} ${top} ${width + pad * 2} ${height}`}
				overflow="visible"
				aria-hidden="true"
				focusable="false"
				className="inline-block align-baseline"
				style={{
					width: scale
						? (width + pad * 2) * scale
						: `${((width + pad * 2) / HAND_X_HEIGHT) * 0.5}em`,
					height: scale ? height * scale : `${(height / HAND_X_HEIGHT) * 0.5}em`,
					marginBottom: scale ? -BELOW * HAND_X_HEIGHT * scale : `${-BELOW * 0.5}em`,
				}}
			>
				<g
					fill="none"
					stroke="currentColor"
					strokeWidth={HAND_X_HEIGHT * WEIGHT}
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					{strokes.map((s, i) => (
						<path
							// biome-ignore lint/suspicious/noArrayIndexKey: strokes are a fixed layout
							key={i}
							d={s.d}
							transform={`translate(${s.x} 0)`}
							pathLength={1}
							style={inkStyle(animate, drawn, times[i]?.start ?? 0, times[i]?.duration ?? 0)}
						/>
					))}
				</g>
			</svg>
		</span>
	)
}

export interface SignatureProps extends WriteProps {
	/** Height in CSS pixels; the width follows (68 × 34). */
	height: number
	label?: string
	/** Pen width in box units (the B's own is 3); small sizes read better a little heavier. */
	weight?: number
}

/** The wordmark: buna written in one line, the B flowing into u-n-a. */
export function Signature({
	height,
	weight = 3,
	draw = false,
	delay = 0,
	label = "Buna",
	className,
}: SignatureProps) {
	const reduce = useReducedMotion()
	const animate = draw && !reduce
	const drawn = useDrawOn(animate)
	const { width, height: boxHeight, stroke } = SIGNATURE_BOX
	return (
		<svg
			viewBox={`0 0 ${width} ${boxHeight}`}
			overflow="visible"
			width={(height * width) / boxHeight}
			height={height}
			role="img"
			aria-label={label}
			focusable="false"
			className={cn("inline-block shrink-0", className)}
		>
			<path
				d={SIGNATURE}
				pathLength={1}
				fill="none"
				stroke="currentColor"
				strokeWidth={weight ?? stroke}
				strokeLinecap="round"
				strokeLinejoin="round"
				style={inkStyle(animate, drawn, delay, 1300)}
			/>
		</svg>
	)
}

export interface PenMarkProps extends WriteProps {
	name: PenMarkName
	/** Stretch to the box the caller gives it (underline, strike); the pen keeps its weight. */
	stretch?: boolean
	/** Pen width in CSS pixels when stretched. */
	weight?: number
	duration?: number
}

/** A mark the pen makes on the page: underline, circle, tick, strike, arrow, scribble. */
export function PenMark({
	name,
	stretch = false,
	weight = 2.5,
	draw = false,
	delay = 0,
	duration = 420,
	className,
}: PenMarkProps) {
	const reduce = useReducedMotion()
	const animate = draw && !reduce
	const drawn = useDrawOn(animate)
	const { d, box } = PEN_MARKS[name]
	// A stretched mark keeps its pen width with a non-scaling stroke, where dashes don't hold their
	// length, so it is wiped on left to right instead of traced.
	const wipe: CSSProperties | undefined =
		stretch && animate
			? {
					clipPath: drawn ? "inset(-50% -5% -50% -5%)" : "inset(-50% 100% -50% -5%)",
					transition: `clip-path ${duration}ms cubic-bezier(0.3, 0, 0.6, 1) ${delay}ms`,
				}
			: undefined
	return (
		<svg
			style={wipe}
			viewBox={box.join(" ")}
			overflow="visible"
			preserveAspectRatio={stretch ? "none" : undefined}
			aria-hidden="true"
			focusable="false"
			className={cn("pointer-events-none", className)}
		>
			<path
				d={d}
				pathLength={stretch ? undefined : 1}
				fill="none"
				stroke="currentColor"
				strokeWidth={stretch ? weight : 3}
				vectorEffect={stretch ? "non-scaling-stroke" : undefined}
				strokeLinecap="round"
				strokeLinejoin="round"
				style={stretch ? undefined : inkStyle(animate, drawn, delay, duration)}
			/>
		</svg>
	)
}
