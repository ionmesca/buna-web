// Upcoming's controls, right of the tabs: the filters, List or Grid (desktop only: phones keep the
// list), and on desktop the quiet "+" for a manual meal (the agent owns the plan; native keeps
// this add in the top bar, never in an empty state).
import { IconButton } from "@/design-system/components/IconButton"
import { LayoutSwitch } from "@/design-system/components/LayoutSwitch"
import type { PlanMeal } from "../rows"
import type { FilterId } from "../rules"
import { usePlanHost } from "./context"
import { PlanFilters } from "./PlanFilters"

export function PlanToolbar({
	rows,
	filters,
	onFilters,
	desktop,
	view,
	onView,
}: {
	rows: PlanMeal[]
	filters: FilterId[]
	onFilters(next: FilterId[]): void
	desktop: boolean
	view: "list" | "grid"
	onView(next: "list" | "grid"): void
}) {
	const host = usePlanHost()
	return (
		<div className="flex items-center gap-xs">
			<PlanFilters rows={rows} value={filters} onChange={onFilters} />
			{desktop ? (
				<>
					<LayoutSwitch value={view} onValueChange={onView} />
					<IconButton
						icon="add"
						size="desktop"
						aria-label="Add a meal"
						onClick={() => host.openAddMeal()}
						className="text-label-secondary"
					/>
				</>
			) : null}
		</div>
	)
}
