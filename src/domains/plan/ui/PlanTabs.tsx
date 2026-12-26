// Upcoming and History, with Upcoming's controls at the far end. On the desktop the row stands in the
// screen's header, beside the title; on a phone it is pinned under it.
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
				aria-label="Plan views"
				value={tab}
				onValueChange={(next) => onSearch({ tab: next === "upcoming" ? undefined : next })}
				items={[
					{ value: "upcoming", label: "Upcoming", badge: suggested },
					{ value: "history", label: "History" },
				]}
			/>
			<span className="grow" />
			{tab === "upcoming" ? (
				<PlanToolbar
					rows={rows}
					filters={filters}
					onFilters={(next) => onSearch({ filter: serializeFilters(next) })}
					desktop={desktop}
					view={view}
					onView={(next) => onSearch({ view: next === "list" ? undefined : next })}
				/>
			) : null}
		</>
	)
}

/** The phone's row under the title. History has no controls: it keeps their height, so the tabs never
 *  move. */
export function TabRow({ children }: { children: ReactNode }) {
	return (
		<PinnedRow>
			<div className="flex min-h-[calc(var(--touch-target)+var(--spacing-md))] items-center gap-sm px-xl pb-md">
				{children}
			</div>
		</PinnedRow>
	)
}
