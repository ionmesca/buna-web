// The desktop's controls for Upcoming, at the end of the header: the filters, List or Grid, and the quiet
// "+" for a manual meal (the agent owns the plan; native keeps this add in the top bar, never in an empty
// state). A phone has the filters behind the room's name (plan-options.ts) and keeps the list.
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
	view,
	onView,
}: {
	rows: PlanMeal[]
	filters: FilterId[]
	onFilters(next: FilterId[]): void
	view: "list" | "grid"
	onView(next: "list" | "grid"): void
}) {
	const host = usePlanHost()
	return (
		// The last glyph, not its button's empty rim, ends on the page's edge over the rows' marks.
		<div data-end="tools" className="-mr-[7px] flex items-center gap-xs">
			<PlanFilters rows={rows} value={filters} onChange={onFilters} />
			<LayoutSwitch value={view} onValueChange={onView} />
			<IconButton
				icon="add"
				size="desktop"
				aria-label="Add a meal"
				onClick={() => host.openAddMeal()}
				className="text-label-secondary"
			/>
		</div>
	)
}
