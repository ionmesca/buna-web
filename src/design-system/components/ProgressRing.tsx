// The one check indicator on the Shopping list, at two scales (native ProgressRing.swift):
// a line's own check (row) and a section's share of done (section, drawn lighter). A third,
// steps, counts the steps of a checklist (Set up this Buna): a green arc on a faint track, so a
// part-done count reads at a glance where the quiet section arc would look empty.
// Geometry: a 28 px circle centred in a 44 px slot, or (fit "icon") the ring drawn in an icon's
// box, for a row that lines up with icon rows. Empty is the outline, partial lays an arc over it
// from 12 o'clock, complete is the one green disc + check.
// Every state is a CSS transition on a stable node, so a re-tap mid-flight retargets.
import { cn } from "../cn"
import { Icon } from "../icons/Icon"

export type ProgressRingScale = "row" | "section" | "steps"

export interface ProgressRingProps {
	done: number
	total: number
	scale?: ProgressRingScale
	/** slot: a 28 px ring in the 44 px touch slot. icon: the ring fills an icon's box
	 * (`--icon-sm`; size it with className), for a row whose other rows lead with an icon. */
	fit?: "slot" | "icon"
	/** Names the ring as a progressbar ("Produce"). Omit when a sibling already states the count:
	 * the ring is then hidden from assistive tech, as native's is. */
	label?: string
	className?: string
}

const DIM = { row: "opacity-80", section: "opacity-50", steps: "" } as const
const TRACK = {
	row: "stroke-label-secondary",
	section: "stroke-label-secondary/45",
	steps: "stroke-divider",
} as const
const ARC = {
	row: "stroke-action-quiet",
	section: "stroke-action-quiet",
	steps: "stroke-status-success",
} as const
/** In a 28-unit box: 2 at 28 px; heavier in an icon's box, so it draws about 1.7 px there. */
const STROKE = { slot: 2, icon: 3 } as const

function a11y(label: string | undefined, done: number, total: number) {
	if (!label) return { "aria-hidden": true as const }
	return {
		role: "progressbar",
		"aria-label": label,
		"aria-valuemin": 0,
		"aria-valuemax": total,
		"aria-valuenow": Math.min(done, total),
		"aria-valuetext": `${Math.min(done, total)} of ${total}`,
	}
}

export function ProgressRing({
	done,
	total,
	scale = "row",
	fit = "slot",
	label,
	className,
}: ProgressRingProps) {
	const fraction = total > 0 ? Math.min(Math.max(done / total, 0), 1) : 0
	const complete = total > 0 && done >= total
	const state = complete ? "complete" : fraction > 0 ? "partial" : "empty"
	const stroke = STROKE[fit]
	const radius = 14 - stroke / 2 // the stroke drawn inside the edge
	const face = fit === "icon" ? "size-full" : "size-7"
	return (
		<span
			data-state={state}
			data-scale={scale}
			className={cn(
				"group/ring relative inline-grid shrink-0 place-items-center",
				fit === "icon" ? "size-(--icon-sm)" : "size-(--touch-target)",
				className,
			)}
			{...a11y(label, done, total)}
		>
			<svg
				viewBox="0 0 28 28"
				className={cn(
					"col-start-1 row-start-1 transition-opacity duration-(--dur-color) ease-out group-data-[state=complete]/ring:opacity-0",
					face,
				)}
				aria-hidden="true"
			>
				<circle
					cx="14"
					cy="14"
					r={radius}
					fill="none"
					strokeWidth={stroke}
					className={TRACK[scale]}
				/>
				<circle
					cx="14"
					cy="14"
					r={radius}
					fill="none"
					strokeWidth={stroke}
					strokeLinecap="round"
					pathLength={100}
					strokeDasharray="100 100"
					strokeDashoffset={100 - fraction * 100}
					transform="rotate(-90 14 14)"
					className={cn(
						"transition-[stroke-dashoffset,opacity] duration-(--dur-spring-progress) ease-progress group-data-[state=empty]/ring:opacity-0",
						ARC[scale],
					)}
				/>
			</svg>
			<span
				className={cn(
					"col-start-1 row-start-1 grid place-items-center rounded-full bg-status-success text-ink-on-solid",
					"transition-opacity duration-(--dur-color) ease-out",
					face,
					complete ? DIM[scale] : "opacity-0",
				)}
			>
				<Icon
					name="check"
					size={fit === "icon" ? "xs" : "sm"}
					className="scale-(--enter-scale-badge) opacity-0 transition-[scale,opacity] duration-(--dur-snappy-cross-off) ease-snappy group-data-[state=complete]/ring:scale-100 group-data-[state=complete]/ring:opacity-100"
				/>
			</span>
		</span>
	)
}
