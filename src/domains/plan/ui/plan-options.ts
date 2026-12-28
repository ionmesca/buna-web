// What the Plan can do, behind its name on a phone: planning the days ahead, and what to show. The same
// filters as the desktop's funnel (PlanFilters), each on or off by itself.
import type { MenuSection } from "@/design-system/components/AdaptiveMenu"
import { useOffered } from "@/design-system/components/FilterDrawer"
import { filterGroups, type PlanFiltersProps, toggled } from "./filter-groups"

export function usePlanOptions(
	{ rows, value, onChange }: PlanFiltersProps,
	/** Leave out where there is nobody to ask. */
	onPlanAhead?: () => void,
): { upcoming: MenuSection[]; history: undefined } {
	const shows = filterGroups(rows, useOffered(value)).flatMap((group) => group.options)
	const upcoming: MenuSection[] = []
	if (onPlanAhead)
		upcoming.push({ rows: [{ label: "Plan ahead", icon: "sparkles", onSelect: onPlanAhead }] })
	if (shows.length > 0)
		upcoming.push({
			label: "Show only",
			many: true,
			rows: shows.map(({ id, label, icon }) => ({
				key: id,
				label,
				icon,
				selected: value.includes(id),
				onSelect: () => onChange(toggled(value, id)),
			})),
		})
	// History has nothing to plan and nothing to filter.
	return { upcoming, history: undefined }
}
