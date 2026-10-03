// The "+" sheet's doors (native PlusMenu.swift, PlusPanelMetrics). One row of equal tiles that
// fills the panel, main action first by position only: a card tile holding the glyph, the short
// label under it. Nothing is green, nothing is highlighted. The row holds only while every label
// fits its column whole at the one caption size; otherwise, and always for a single door, the
// panel is a list of full-width rows with the whole verb. Never a squeezed row.

import { type ComponentProps, useLayoutEffect, useRef, useState } from "react"
import { cn } from "../cn"
import { Icon, type IconName } from "../icons/Icon"

export interface PlusAction {
	id: string
	/** The short words under the tile, one line ("Add item", "Check receipt"). */
	label: string
	/** The whole verb, for screen readers and the list ("Check a receipt"). Defaults to `label`. */
	fullLabel?: string
	icon: IconName
	onSelect: () => void
}

const PRESS =
	"cursor-pointer transition-[scale,opacity] duration-(--dur-press) ease-out active:scale-(--press-scale) active:opacity-(--press-opacity)"

// Native sets the glyph at a 24 pt font (--plus-glyph-size); <Icon> draws 1.3 × the font size it
// sits in, the same mapping every native glyph takes on the web.
const GLYPH = "inline-flex leading-none [font-size:var(--plus-glyph-size)]"

export interface PlusTileProps extends Omit<ComponentProps<"button">, "children" | "aria-label"> {
	icon: IconName
	label: string
	fullLabel?: string
}

/** One door in the row: the tile and its label are one button, so the whole column is the target. */
export function PlusTile({
	icon,
	label,
	fullLabel,
	className,
	type = "button",
	...rest
}: PlusTileProps) {
	return (
		<button
			type={type}
			aria-label={fullLabel ?? label}
			className={cn(
				"group flex min-w-0 flex-col items-center gap-sm rounded-card",
				PRESS,
				className,
			)}
			{...rest}
		>
			<span className="relative isolate grid h-(--plus-tile-height) w-full place-items-center rounded-(--plus-tile-radius) bg-card text-label-primary [box-shadow:var(--shadow-top-light)]">
				<span
					aria-hidden="true"
					className="absolute inset-0 -z-10 rounded-[inherit] transition-[background-color] duration-(--dur-hover) ease-out group-hover:bg-fill-hover"
				/>
				<span className={GLYPH}>
					<Icon name={icon} />
				</span>
			</span>
			<span className="w-full overflow-hidden whitespace-nowrap text-center text-caption text-label-primary">
				{label}
			</span>
		</button>
	)
}

function PlusRow({ action }: { action: PlusAction }) {
	return (
		<button
			type="button"
			onClick={action.onSelect}
			className={cn(
				"flex w-full items-center gap-md rounded-row bg-card px-md py-row-gap text-left text-row-title font-normal text-label-primary",
				"[box-shadow:var(--shadow-top-light)]",
				PRESS,
			)}
		>
			<Icon name={action.icon} />
			<span className="min-w-0 flex-1">{action.fullLabel ?? action.label}</span>
		</button>
	)
}

/** True while every label fits its column at full size. Measures the labels' natural widths
 * (hidden copies) against the column width, again whenever the labels change, the panel resizes
 * or fonts load. */
function useRowFits(count: number, labels: string) {
	const panel = useRef<HTMLFieldSetElement>(null)
	const [fits, setFits] = useState(true)
	// biome-ignore lint/correctness/useExhaustiveDependencies: new labels at the same count must be measured again
	useLayoutEffect(() => {
		const node = panel.current
		if (!node || count < 2) return
		const measure = () => {
			const gap = Number.parseFloat(getComputedStyle(node).getPropertyValue("--plus-tile-gap")) || 0
			const column = (node.clientWidth - gap * (count + 1)) / count
			const labels = node.querySelectorAll<HTMLElement>("[data-plus-measure]")
			setFits([...labels].every((label) => label.getBoundingClientRect().width <= column))
		}
		measure()
		const observer = new ResizeObserver(measure)
		observer.observe(node)
		void document.fonts?.ready.then(measure)
		return () => observer.disconnect()
	}, [count, labels])
	return { panel, fits }
}

export interface PlusPanelProps {
	/** The page's name ("Shopping"): the panel's accessible name. */
	title: string
	/** The page's doors, main first. At most four are shown. */
	actions: readonly PlusAction[]
	className?: string
}

export const PLUS_MAX_TILES = 4

export function PlusPanel({ title, actions, className }: PlusPanelProps) {
	const doors = actions.slice(0, PLUS_MAX_TILES)
	const { panel, fits } = useRowFits(doors.length, doors.map((d) => d.label).join("\n"))
	const row = doors.length >= 2 && fits
	return (
		<fieldset
			ref={panel}
			aria-label={title}
			data-layout={row ? "row" : "list"}
			className={cn(
				"material-chrome relative min-w-0 overflow-hidden rounded-panel",
				"[box-shadow:var(--shadow-hairline),var(--shadow-top-light)]",
				className,
			)}
		>
			<div className="bg-surface/96">
				{row ? (
					<div className="grid auto-cols-fr grid-flow-col gap-(--plus-tile-gap) p-(--plus-tile-gap)">
						{doors.map((action) => (
							<PlusTile
								key={action.id}
								icon={action.icon}
								label={action.label}
								fullLabel={action.fullLabel}
								onClick={action.onSelect}
							/>
						))}
					</div>
				) : (
					<div className="flex flex-col gap-xs p-md">
						{doors.map((action) => (
							<PlusRow key={action.id} action={action} />
						))}
					</div>
				)}
			</div>
			<div aria-hidden="true" className="invisible absolute top-0 left-0 h-0 overflow-hidden">
				{doors.map((action) => (
					<span
						key={action.id}
						data-plus-measure=""
						className="absolute whitespace-nowrap text-caption"
					>
						{action.label}
					</span>
				))}
			</div>
		</fieldset>
	)
}
