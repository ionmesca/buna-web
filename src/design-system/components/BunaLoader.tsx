// Buna at work: the b stays whole and a round line runs in its belly. The app's one loader (native
// BunaLoader). The line is cut out of the b, so it shows whatever is behind. Green on the page; inside
// a button or on a photo the caller gives it that ground's ink. Done, it shows a tick, for as long as its
// host keeps it. Reduced motion: the line stands still.
import { useId } from "react"
import { BUNA_B, BUNA_BELLY } from "../art/buna-mark.art"
import { cn } from "../cn"
import { BunaTick } from "./BunaTick"

export interface BunaLoaderProps {
	/** Its height in CSS pixels: 14 in a badge, 18 beside words, 32 alone on a page. */
	height?: number
	/** The work has ended well: a tick in place of the line. */
	done?: boolean
	className?: string
}

export function BunaLoader({ height = 22, done, className }: BunaLoaderProps) {
	const mask = useId()
	const { cx, cy, small } = BUNA_BELLY
	const { radius, line } = height < small.below ? small : BUNA_BELLY
	return (
		<svg
			viewBox={BUNA_B.viewBox}
			height={height}
			width={(height * BUNA_B.width) / BUNA_B.height}
			className={cn("inline-block shrink-0 text-brand", className)}
			aria-hidden="true"
			focusable="false"
			data-working={done ? undefined : ""}
		>
			<mask id={mask}>
				<path d={BUNA_B.path} fill="white" />
				{done ? (
					<g stroke="black">
						<BunaTick />
					</g>
				) : (
					<circle
						cx={cx}
						cy={cy}
						r={radius}
						pathLength={360}
						fill="none"
						stroke="black"
						strokeWidth={line}
						strokeLinecap="round"
						className="buna-line"
						style={{ transformOrigin: `${cx}px ${cy}px` }}
					/>
				)}
			</mask>
			<path d={BUNA_B.path} fill="currentColor" mask={`url(#${mask})`} />
		</svg>
	)
}
