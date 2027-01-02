// What narrows the Library, in the one FilterDrawer behind the funnel beside the search; and what applies,
// as chips over the recipes. A Library with nothing to choose from has no funnel.
import { AppliedFilters } from "@/design-system/components/AppliedFilters"
import { FilterDrawer, useOffered } from "@/design-system/components/FilterDrawer"
import { type Facets, type LibraryFilter, NO_FILTER } from "../browse"
import { markOf } from "./FilterMark"
import { chosen, filterGroups, labelOf, toggled } from "./filter-groups"

interface FilterProps {
	filter: LibraryFilter
	onFilter(filter: LibraryFilter): void
}

export function LibraryFilters({ facets, filter, onFilter }: FilterProps & { facets: Facets }) {
	const on = chosen(filter)
	const groups = filterGroups(facets, useOffered(on)).map((group) => ({
		...group,
		options: group.options.map((option) => ({ ...option, mark: markOf(option.id) })),
	}))
	if (groups.length === 0) return null
	return (
		<FilterDrawer
			groups={groups}
			selected={on}
			onToggle={(id) => onFilter(toggled(filter, id))}
			onClear={() => onFilter(NO_FILTER)}
			className="bg-muted desktop:size-8"
		/>
	)
}

/** The funnel these were chosen with, where the page shows it: the last chip hands it the focus. */
const funnel = () =>
	[...document.querySelectorAll<HTMLElement>('button[aria-label^="Filters"]')].find((button) =>
		button.checkVisibility(),
	)

/** What applies, over the recipes. */
export function ActiveFilters({ filter, onFilter }: FilterProps) {
	return (
		<AppliedFilters
			filters={chosen(filter).map((id) => ({ id, label: labelOf(id) }))}
			onRemove={(id) => onFilter(toggled(filter, id))}
			onClear={() => onFilter(NO_FILTER)}
			after={funnel}
		/>
	)
}
