// The Plan's filters behind the desktop's funnel: OR within a group and AND across. The choice lives in the
// URL (`?filter=`), so a filtered Plan is a link.
import { AppliedFilters } from "@/design-system/components/AppliedFilters"
import { FilterDrawer, useOffered } from "@/design-system/components/FilterDrawer"
import { filterGroups, type PlanFiltersProps, toggled } from "./filter-groups"

export function PlanFilters({ rows, value, onChange }: PlanFiltersProps) {
	return (
		<FilterDrawer
			groups={filterGroups(rows, useOffered(value))}
			selected={value}
			onToggle={(id) => onChange(toggled(value, id))}
			onClear={() => onChange([])}
		/>
	)
}

/** What applies, on a phone: each with a small ✕, under the switch. */
export function PlanFiltersOn({
	tab,
	rows,
	value,
	onChange,
}: PlanFiltersProps & { tab: "upcoming" | "history" }) {
	if (tab === "history") return null
	const names = new Map(
		filterGroups(rows, value).flatMap((group) =>
			group.options.map((each) => [each.id, each.label]),
		),
	)
	return (
		<AppliedFilters
			filters={value.map((id) => ({ id, label: names.get(id) ?? id }))}
			onRemove={(id) => onChange(toggled(value, id))}
			onClear={() => onChange([])}
		/>
	)
}
