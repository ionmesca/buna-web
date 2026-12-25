// The Week's filters (native MealFilter): Meal and Status, only the values in view, OR within a
// group and AND across. The choice lives in the URL (`?filter=`), so a filtered Plan is a link.
import { FilterDrawer, type FilterGroup, useOffered } from "@/design-system/components/FilterDrawer"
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

export function PlanFilters({
	rows,
	value,
	onChange,
}: {
	/** The rows in view, before filtering: options come from what is there, and from what is chosen. */
	rows: PlanMeal[]
	value: FilterId[]
	onChange(next: FilterId[]): void
}) {
	const { slot, status } = filterOptions(rows, useOffered(value))
	const groups: FilterGroup<FilterId>[] = [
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
	return (
		<FilterDrawer
			groups={groups}
			selected={value}
			onToggle={(id) =>
				onChange(value.includes(id) ? value.filter((each) => each !== id) : [...value, id])
			}
			onClear={() => onChange([])}
		/>
	)
}
