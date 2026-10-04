// Upcoming's controls, right of the tabs: the filters, List or Grid (desktop only: phones keep the
// list), and on desktop the quiet "+" for a manual meal (the agent owns the plan; native keeps
// this add in the top bar, never in an empty state).
import { Icon } from "@/design-system/icons/Icon"
import type { PlanMeal } from "../rows"
import type { FilterId } from "../rules"
import { usePlanHost } from "./context"
import { PlanFilters } from "./PlanFilters"

const TOGGLE =
	"grid size-(--icon-button) cursor-pointer place-items-center rounded-chip text-label-secondary hover:bg-fill-hover aria-pressed:bg-card aria-pressed:text-label-primary aria-pressed:shadow-hairline"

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
					<fieldset className="flex items-center gap-0.5 rounded-[calc(var(--radius-chip)+2px)] bg-muted p-0.5">
						<legend className="sr-only">Layout</legend>
						<button
							type="button"
							className={TOGGLE}
							aria-pressed={view === "list"}
							aria-label="List"
							onClick={() => onView("list")}
						>
							<Icon name="list" size="sm" />
						</button>
						<button
							type="button"
							className={TOGGLE}
							aria-pressed={view === "grid"}
							aria-label="Grid"
							onClick={() => onView("grid")}
						>
							<Icon name="apps" size="sm" />
						</button>
					</fieldset>
					<button
						type="button"
						aria-label="Add a meal"
						onClick={() => host.openAddMeal()}
						className="grid size-(--icon-button) cursor-pointer place-items-center rounded-full text-label-secondary hover:bg-fill-hover"
					>
						<Icon name="add" size="sm" />
					</button>
				</>
			) : null}
		</div>
	)
}
