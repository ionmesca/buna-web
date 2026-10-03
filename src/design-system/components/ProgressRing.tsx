// The one check indicator on the Shopping list, at two scales (native ProgressRing.swift):
// a line's own check (row) and a section's share of done (section, drawn lighter).
// Geometry never changes: a 28 px circle centred in a 44 px slot. Empty is the outline,
// partial lays a neutral arc over it from 12 o'clock, complete is the one green disc + check.
// Every state is a CSS transition on a stable node, so a re-tap mid-flight retargets.
import { clsx } from "cn/lite"
import { Icon } from "../icons/Icon"

export type ProgressRingScale = "row" | "section"

export interface ProgressRingProps {
	done: number
	total: number
	scale?: ProgressRingScale
	/** Names the ring as a progressbar ("Produce"). Omit when a sibling already states the count:
	 * the ring is then hidden from assistive tech, as native's is. */
	label?: string
	className?: string
}

const RADIUS = 13 // 28 px box, 2 px stroke drawn inside the edge
const DIM = { row: "opacity-80", section: "opacity-50" } as const
const TRACK = { row: "stroke-label-secondary", section: "stroke-label-secondary/45" } as const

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

export function ProgressRing({ done, total, scale = "row", label, className }: ProgressRingProps) {
	const fraction = total > 0 ? Math.min(Math.max(done / total, 0), 1) : 0
	const complete = total > 0 && done >= total
	const state = complete ? "complete" : fraction > 0 ? "partial" : "empty"
	return (
		<span
			data-state={state}
			data-scale={scale}
			className={clsx(
				"group/ring relative inline-grid size-(--touch-target) shrink-0 place-items-center",
				className,
			)}
			{...a11y(label, done, total)}
		>
			<svg
				viewBox="0 0 28 28"
				className="col-start-1 row-start-1 size-7 transition-opacity duration-(--dur-color) ease-out group-data-[state=complete]/ring:opacity-0"
				aria-hidden="true"
			>
				<circle cx="14" cy="14" r={RADIUS} fill="none" strokeWidth="2" className={TRACK[scale]} />
				<circle
					cx="14"
					cy="14"
					r={RADIUS}
					fill="none"
					strokeWidth="2"
					strokeLinecap="round"
					pathLength={100}
					strokeDasharray="100 100"
					strokeDashoffset={100 - fraction * 100}
					transform="rotate(-90 14 14)"
					className="stroke-action-quiet transition-[stroke-dashoffset,opacity] duration-(--dur-spring-progress) ease-progress group-data-[state=empty]/ring:opacity-0"
				/>
			</svg>
			<span
				className={clsx(
					"col-start-1 row-start-1 grid size-7 place-items-center rounded-full bg-status-success text-ink-on-solid",
					"transition-opacity duration-(--dur-color) ease-out",
					complete ? DIM[scale] : "opacity-0",
				)}
			>
				<Icon
					name="check"
					size="sm"
					className="scale-(--enter-scale-badge) opacity-0 transition-[scale,opacity] duration-(--dur-snappy-cross-off) ease-snappy group-data-[state=complete]/ring:scale-100 group-data-[state=complete]/ring:opacity-100"
				/>
			</span>
		</span>
	)
}
