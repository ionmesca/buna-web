// The Plan's filters as groups of rows (native MealFilter): Meal and Status, only the values in view and
// what is chosen. The funnel's sheet (PlanFilters) and the phone's options (plan-options.ts) both read them.
import type { FilterGroup } from "@/design-system/components/FilterDrawer"
import type { IconName } from "@/design-system/icons/Icon"
import { type MealStatus, type MealType, mealTypeLabel, type PlanMeal, STATUS_WORD } from "../rows"
import { type FilterId, filterOptions } from "../rules"

const SLOT_ICON: Record<MealType, IconName> = {
	breakfast: "breakfast",
	lunch: "lunch",
	dinner: "dinner",
	snack: "coffee",
}
const STATUS_ICON: Record<MealStatus, IconName> = {
	suggested: "circleDashed",
	planned: "circle",
	cooked: "done",
	skipped: "skipped",
}

/** @param offered everything chosen since the page opened (`useOffered`). */
export function filterGroups(
	rows: PlanMeal[],
	offered: readonly FilterId[],
): FilterGroup<FilterId>[] {
	const { slot, status } = filterOptions(rows, offered)
	return [
		{
			title: "Meal",
			options: slot.map((type) => ({
				id: `slot:${type}`,
				label: mealTypeLabel(type),
				icon: SLOT_ICON[type],
			})),
		},
		{
			title: "Status",
			options: status.map((each) => ({
				id: `status:${each}`,
				label: STATUS_WORD[each],
				icon: STATUS_ICON[each],
				filled: each === "cooked",
			})),
		},
	]
}

export interface PlanFiltersProps {
	/** The rows in view, before filtering: options come from what is there, and from what is chosen. */
	rows: PlanMeal[]
	value: FilterId[]
	onChange(next: FilterId[]): void
}

export const toggled = (filters: FilterId[], id: FilterId): FilterId[] =>
	filters.includes(id) ? filters.filter((each) => each !== id) : [...filters, id]
