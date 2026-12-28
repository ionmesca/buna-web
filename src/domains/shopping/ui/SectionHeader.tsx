// A section's marker over its lines (native ShoppingRows.swift ShoppingSectionHeader): the title, the exact
// count, and the ring that opens the section's actions, in the rows' own lanes (GroceryRow).
import { cn } from "@/design-system/cn"
import { listItem } from "@/design-system/components/ListMotion"
import { ProgressRing } from "@/design-system/components/ProgressRing"
import { RollingCount } from "@/design-system/components/RollingCount"
import { BAND } from "@/design-system/layout"
import type { Section } from "../rules"
import { IN_BAND, MENU_LANE, ROW_GUTTER } from "./GroceryRow"

export function SectionHeader({
	section,
	index,
	headingId,
	onOpenActions,
}: {
	section: Section
	/** Its place in the list: the phone's first marker stands nearer. */
	index: number
	headingId: string
	onOpenActions(): void
}) {
	return (
		<div {...listItem(`#${section.id}`)} className={BAND}>
			<div
				className={cn(
					"flex items-center gap-sm pb-sm desktop:gap-xs",
					// The ring's slot is taller than the words: the first marker still starts where the Plan's does.
					index === 0 ? "max-desktop:-mt-xs" : "pt-md",
					ROW_GUTTER,
					IN_BAND,
				)}
			>
				<h2 id={headingId} className="min-w-0 flex-1 truncate text-section text-label-primary">
					{section.title}
				</h2>
				<span aria-hidden="true" className={cn("text-subtitle text-label-secondary", MENU_LANE)}>
					<RollingCount value={section.done} />/<RollingCount value={section.total} />
				</span>
				<button
					type="button"
					aria-label={section.label}
					onClick={onOpenActions}
					className="press-scale grid shrink-0 place-items-center rounded-full"
				>
					{/* The 44 px lane keeps its width (the circle stays over the rows' rings); the band
				    is 34 px tall, so the slot is too. */}
					<ProgressRing
						done={section.done}
						total={section.total}
						scale="section"
						className="desktop:h-(--band-height)"
					/>
				</button>
			</div>
		</div>
	)
}
