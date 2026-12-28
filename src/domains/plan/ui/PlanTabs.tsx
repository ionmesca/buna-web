// Upcoming and History, and the calendar over both, which is neither: with it open no tab is on. On the
// desktop they stand in the screen's header, beside the title, with the controls at the far end
// (PlanToolbar); on a phone they are one switch across the page, pinned under the room's name.
import type { ReactNode } from "react"
import { PinnedRow } from "@/design-system/components/PinnedRow"
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"
import type { PlanMeal } from "../rows"
import { type PlanPlace, type PlanSearchPatch, toList } from "../search"

export interface PlanTabsProps {
	place: PlanPlace
	rows: PlanMeal[]
	desktop: boolean
	onSearch(patch: PlanSearchPatch): void
}

export function PlanTabs({ place, rows, desktop, onSearch }: PlanTabsProps) {
	return (
		<SegmentedTabs
			variant={desktop ? "tabs" : "room"}
			aria-label="Plan views"
			value={place === "calendar" ? null : place}
			onValueChange={(next) => onSearch(toList(next))}
			items={[
				{
					value: "upcoming",
					label: "Upcoming",
					badge: rows.filter((row) => row.status === "suggested").length,
				},
				{ value: "history", label: "History" },
			]}
		/>
	)
}

/** The phone's row under the title; what narrows the list stands under the switch. */
export function TabRow({ children, applied }: { children: ReactNode; applied?: ReactNode }) {
	return (
		<PinnedRow>
			<div className="flex flex-col gap-md px-xl pb-md">
				{children}
				{applied}
			</div>
		</PinnedRow>
	)
}
