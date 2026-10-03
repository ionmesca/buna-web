// Done's peak-end picture (owner ruling 2026-10-03: Done = the kraft tally tag): a kraft luggage
// tag photo with one pen mark per cook, in groups of five. Older marks are ink, already there;
// only the newest, in tomato, draws itself on (350 ms on the draw curve, 200 ms after mount),
// multiplied into the paper. Reduced motion: drawn already. A long history caps at 30 marks.
import type { CSSProperties } from "react"
import { useDrawOn } from "../art/draw-on"
import { tallyLabel, tallyMarks } from "../art/tally"
import { TALLY_INK } from "../art/tally.art"
import { cn } from "../cn"
import { useReducedMotion } from "../motion"
import { FadeImage, ImageFrame } from "./DishPlate"

export interface TallyTagProps {
	/** Times cooked, counting the cook just finished (a first cook shows one mark). */
	count: number
	/** Draw the newest mark on after mount. Off: every mark is already there. */
	drawNewest?: boolean
	/** Overrides the accessible name ("Cooked 12 times"). */
	label?: string
	className?: string
}

// The photo is cropped to the tag's square (tag-kraft.webp, 640 px); in its 480 box the tally's
// 120 box sits centred, 190 across, turned 12° clockwise (TALLY.md).
const PLACE = "translate(240 240) rotate(12) translate(-95 -95) scale(1.583333)"

export function TallyTag({ count, drawNewest = false, label, className }: TallyTagProps) {
	const reduce = useReducedMotion()
	const animate = drawNewest && !reduce
	const drawn = useDrawOn(animate)
	const marks = tallyMarks(count)
	const newest = marks.at(-1)
	const older = marks
		.slice(0, -1)
		.map((mark) => mark.d)
		.join(" ")
	const newestStyle: CSSProperties | undefined = animate
		? {
				strokeDasharray: "1 2",
				strokeDashoffset: drawn ? 0 : 1.002,
				transition: "stroke-dashoffset var(--dur-tally-draw) var(--ease-draw) 200ms",
			}
		: undefined
	return (
		<div role="img" aria-label={label ?? tallyLabel(count)} className="inline-block">
			<ImageFrame className={cn("aspect-square w-64 rounded-card", className)}>
				<FadeImage src="/art/tally/tag-kraft.webp" alt="" />
				<svg
					viewBox="0 0 480 480"
					className="absolute inset-0 size-full mix-blend-multiply"
					aria-hidden
					focusable="false"
				>
					<g
						transform={PLACE}
						fill="none"
						strokeWidth={3.4}
						strokeLinecap="round"
						strokeLinejoin="round"
					>
						{older ? <path d={older} stroke={TALLY_INK.older} /> : null}
						{newest ? (
							<path d={newest.d} pathLength={1} stroke={TALLY_INK.newest} style={newestStyle} />
						) : null}
					</g>
				</svg>
			</ImageFrame>
		</div>
	)
}
