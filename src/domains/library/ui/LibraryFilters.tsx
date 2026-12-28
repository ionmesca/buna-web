// The Library's tags, the household's own words, in the one FilterDrawer; and the ones that apply, as chips
// over the recipes. Time, food and cuisine are the sentence's (Sentence.tsx). A Library without tags has
// nothing to filter by, and no funnel.
import { AppliedFilters } from "@/design-system/components/AppliedFilters"
import { FilterDrawer, useOffered } from "@/design-system/components/FilterDrawer"
import { type Facets, type LibraryFilter, toggleTag } from "../browse"

interface FilterProps {
	filter: LibraryFilter
	onFilter(filter: LibraryFilter): void
}

export function LibraryFilters({ facets, filter, onFilter }: FilterProps & { facets: Facets }) {
	const { tags } = filter
	const offered = [...new Set([...facets.tags, ...useOffered(tags)])]
	if (offered.length === 0) return null
	return (
		<FilterDrawer
			groups={[{ title: "Tags", options: offered.map((id) => ({ id, label: id, icon: "tag" })) }]}
			selected={tags}
			onToggle={(tag) => onFilter(toggleTag(filter, tag))}
			onClear={() => onFilter({ ...filter, tags: [] })}
			className="bg-muted desktop:size-8"
		/>
	)
}

/** The funnel these were chosen with, where the page shows it: the last chip hands it the focus. */
const funnel = () =>
	[...document.querySelectorAll<HTMLElement>('button[aria-label^="Filters"]')].find((button) =>
		button.checkVisibility(),
	)

/** The tags that apply, over the recipes. */
export function ActiveFilters({ filter, onFilter }: FilterProps) {
	return (
		<AppliedFilters
			filters={filter.tags.map((id) => ({ id, label: id }))}
			onRemove={(tag) => onFilter(toggleTag(filter, tag))}
			onClear={() => onFilter({ ...filter, tags: [] })}
			after={funnel}
		/>
	)
}
