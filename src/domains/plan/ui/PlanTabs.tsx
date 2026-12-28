// Upcoming and History. On the desktop they stand in the screen's header, beside the title, with
// Upcoming's controls at the far end; on a phone they are one switch across the page, pinned under the
// room's name, and the controls are behind that name (plan-options.ts).
import type { ReactNode } from "react"
import { PinnedRow } from "@/design-system/components/PinnedRow"
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"
import type { PlanMeal } from "../rows"
import { type FilterId, serializeFilters } from "../rules"
import type { PlanSearchPatch } from "../search"
import { PlanToolbar } from "./PlanToolbar"

export interface PlanTabsProps {
	tab: "upcoming" | "history"
	view: "list" | "grid"
	filters: FilterId[]
	rows: PlanMeal[]
	desktop: boolean
	onSearch(patch: PlanSearchPatch): void
}

export function PlanTabs({ tab, view, filters, rows, desktop, onSearch }: PlanTabsProps) {
	const suggested = rows.filter((row) => row.status === "suggested").length
	return (
		<>
			<SegmentedTabs
				variant={desktop ? "tabs" : "room"}
				aria-label="Plan views"
				value={tab}
				onValueChange={(next) => onSearch({ tab: next === "upcoming" ? undefined : next })}
				items={[
					{ value: "upcoming", label: "Upcoming", badge: suggested },
					{ value: "history", label: "History" },
				]}
			/>
			{desktop ? <span className="grow" /> : null}
			{desktop && tab === "upcoming" ? (
				<PlanToolbar
					rows={rows}
					filters={filters}
					onFilters={(next) => onSearch({ filter: serializeFilters(next) })}
					view={view}
					onView={(next) => onSearch({ view: next === "list" ? undefined : next })}
				/>
			) : null}
		</>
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
