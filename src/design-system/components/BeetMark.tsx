// The one B mark. Bare, it takes the caller's size and colour (currentColor); inside a container
// it follows the clear-space rule (art/beet-mark.ts): ink 56% of the side, centred by its area
// centroid at 49% down. Decorative unless labelled. Draws itself on only when asked (brand
// moments such as sign-in), never in chrome; reduced motion shows it drawn.
import type { CSSProperties } from "react"
import { BEET_MARK, BEET_MARK_CONTAINER } from "../art/beet-mark"
import { useDrawOn } from "../art/draw-on"
import { cn } from "../cn"
import { useReducedMotion } from "../motion"

/** `logo`: the logo square (sidebar, favicon) in the logo green. `brand`: in-content brand moments. */
export type BeetMarkTone = "logo" | "brand"

interface MarkProps {
	/** Accessible name. Omit when a visible wordmark or button label carries the meaning. */
	label?: string
	/** Draw the stroke on once after mount (1.2 s ease-out). Reduced motion shows it drawn. */
	draw?: boolean
	className?: string
}

const TONE: Record<BeetMarkTone, string> = {
	logo: "fill-logo",
	brand: "fill-brand",
}

function MarkPath({ draw }: { draw: boolean }) {
	const reduce = useReducedMotion()
	const animate = draw && !reduce
	const drawn = useDrawOn(animate)
	const style: CSSProperties | undefined = animate
		? {
				strokeDasharray: 1,
				strokeDashoffset: drawn ? 0 : 1,
				transition: "stroke-dashoffset 1200ms var(--ease-out)",
			}
		: undefined
	return (
		<path
			d={BEET_MARK.path}
			pathLength={1}
			fill="none"
			stroke="currentColor"
			strokeWidth={BEET_MARK.stroke}
			strokeLinecap="round"
			strokeLinejoin="round"
			style={style}
		/>
	)
}

/** The bare mark: 29 × 33, sized by the caller (height or width), coloured by `currentColor`. */
export function BeetMark({ label, draw = false, className }: MarkProps) {
	return (
		<svg
			viewBox={`0 0 ${BEET_MARK.width} ${BEET_MARK.height}`}
			overflow="visible"
			className={cn("inline-block aspect-[29/33] h-[1em] shrink-0", className)}
			role={label ? "img" : undefined}
			aria-label={label}
			aria-hidden={label ? undefined : true}
			focusable="false"
		>
			<MarkPath draw={draw} />
		</svg>
	)
}

export interface BeetMarkTileProps extends MarkProps {
	/** The square's side in CSS pixels. */
	side: number
	tone: BeetMarkTone
}

/** The mark in a filled square, placed by the clear-space rule. One SVG, so it also serialises
 * as a favicon or touch icon. */
export function BeetMarkTile({ side, tone, label, draw = false, className }: BeetMarkTileProps) {
	const { boxHeight, centreX, centreY, radius } = BEET_MARK_CONTAINER
	const unit = (boxHeight * 100) / BEET_MARK.height
	const x = centreX * 100 - (BEET_MARK.width / 2) * unit
	const y = centreY * 100 - (BEET_MARK.height / 2) * unit
	return (
		<svg
			viewBox="0 0 100 100"
			width={side}
			height={side}
			className={cn("inline-block shrink-0 text-ink-on-solid", className)}
			data-tone={tone}
			role={label ? "img" : undefined}
			aria-label={label}
			aria-hidden={label ? undefined : true}
			focusable="false"
		>
			<rect data-ground width={100} height={100} rx={radius * 100} className={TONE[tone]} />
			<g transform={`translate(${x} ${y}) scale(${unit})`}>
				<MarkPath draw={draw} />
			</g>
		</svg>
	)
}
