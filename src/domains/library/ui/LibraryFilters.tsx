// The Library's filters (native CookbookView): Tags, Time and Cuisine, built from what the Library
// actually holds, in the one FilterDrawer; and the ones that apply, as chips under the search row.
// Options OR within a group and AND across; the grid updates as they are picked.
import { AppliedFilters } from "@/design-system/components/AppliedFilters"
import { FilterDrawer, type FilterGroup, useOffered } from "@/design-system/components/FilterDrawer"
import type { IconName } from "@/design-system/icons/Icon"
import { type LibraryFilter, NO_FILTER, TIME_LIMITS, toggleFilter } from "../browse"

type Section = keyof LibraryFilter
type FilterId = `${Section}:${string}`

interface FilterProps {
	filter: LibraryFilter
	onFilter(filter: LibraryFilter): void
}

const TIME_ICON: Record<(typeof TIME_LIMITS)[number]["minutes"], IconName> = {
	30: "timer",
	60: "clock",
}

/** The options that apply, by id, in the order of the groups. */
const chosen = (filter: LibraryFilter): FilterId[] => [
	...filter.tags.map((tag) => `tags:${tag}` as const),
	...filter.maxMinutes.map((minutes) => `maxMinutes:${minutes}` as const),
	...filter.cuisines.map((cuisine) => `cuisines:${cuisine}` as const),
]

function toggled(filter: LibraryFilter, id: FilterId): LibraryFilter {
	const at = id.indexOf(":")
	const section = id.slice(0, at) as Section
	const value = id.slice(at + 1)
	return toggleFilter(filter, section, section === "maxMinutes" ? Number(value) : value)
}

function labelOf(id: FilterId): string {
	const value = id.slice(id.indexOf(":") + 1)
	if (!id.startsWith("maxMinutes:")) return value
	return TIME_LIMITS.find((limit) => String(limit.minutes) === value)?.label ?? `${value} min`
}

export function LibraryFilters({
	facets,
	filter,
	onFilter,
}: FilterProps & { facets: { tags: string[]; cuisines: string[] } }) {
	const of = (section: Section, icon: IconName) => (value: string) => {
		const id: FilterId = `${section}:${value}`
		return { id, label: labelOf(id), icon }
	}
	const offered = useOffered(chosen(filter))
	const withChosen = (section: Section, held: string[]) => [
		...new Set([
			...held,
			...offered
				.filter((id) => id.startsWith(`${section}:`))
				.map((id) => id.slice(section.length + 1)),
		]),
	]
	const groups: FilterGroup<FilterId>[] = [
		{ title: "Tags", options: withChosen("tags", facets.tags).map(of("tags", "tag")) },
		{
			title: "Time",
			options: TIME_LIMITS.map(({ minutes }) =>
				of("maxMinutes", TIME_ICON[minutes])(String(minutes)),
			),
		},
		{
			title: "Cuisine",
			options: withChosen("cuisines", facets.cuisines).map(of("cuisines", "globe")),
		},
	]
	return (
		<FilterDrawer
			groups={groups}
			selected={chosen(filter)}
			onToggle={(id) => onFilter(toggled(filter, id))}
			onClear={() => onFilter(NO_FILTER)}
			className="bg-muted desktop:size-8"
		/>
	)
}

/** What applies, over the recipes. */
export function ActiveFilters({ filter, onFilter }: FilterProps) {
	return (
		<AppliedFilters
			filters={chosen(filter).map((id) => ({ id, label: labelOf(id) }))}
			onRemove={(id) => onFilter(toggled(filter, id))}
			onClear={() => onFilter(NO_FILTER)}
		/>
	)
}
