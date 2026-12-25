// The Library's search row (native CookbookView header): "Search recipes" over titles, cuisines and
// tags; the filters; List or Grid (on the desktop the switch sits in the header instead).
// What applies shows as chips under it.
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { LayoutSwitch } from "@/design-system/components/LayoutSwitch"
import { Icon } from "@/design-system/icons/Icon"
import { FIELD } from "@/design-system/primitives/input"
import type { LibraryFilter } from "../browse"
import { ActiveFilters, LibraryFilters } from "./LibraryFilters"

export type LibraryView = "grid" | "list"

export interface LibraryToolbarProps {
	query: string
	onQuery(query: string): void
	/** What the Library holds to filter by. */
	facets: { tags: string[]; cuisines: string[] }
	filter: LibraryFilter
	onFilter(filter: LibraryFilter): void
	view: LibraryView
	onView(view: LibraryView): void
}

export function LibraryToolbar(props: LibraryToolbarProps) {
	const { query, onQuery, facets, filter, onFilter, view } = props
	return (
		<div className="flex flex-col gap-sm">
			<div className="flex items-center gap-sm">
				<label className="relative min-w-0 flex-1 desktop:max-w-[520px]">
					<span className="sr-only">Search recipes</span>
					<span className="pointer-events-none absolute top-1/2 left-md -translate-y-1/2 text-label-secondary">
						<Icon name="search" />
					</span>
					<input
						type="search"
						value={query}
						placeholder="Search recipes"
						onChange={(event) => onQuery(event.target.value)}
						onKeyDown={(event) => {
							if (event.key === "Escape" && query) {
								event.preventDefault()
								onQuery("")
							}
						}}
						className={cn(
							FIELD,
							"h-(--touch-target) rounded-capsule bg-muted shadow-none pointer-fine:h-9 pl-[calc(var(--spacing-md)*2+1em)] [&::-webkit-search-cancel-button]:hidden",
						)}
					/>
					{query ? (
						<IconButton
							icon="clear"
							aria-label="Clear search"
							size="desktop"
							className="absolute top-1/2 right-[3px] -translate-y-1/2 pointer-coarse:right-0 pointer-coarse:size-(--touch-target)"
							onClick={() => onQuery("")}
						/>
					) : null}
				</label>
				<LibraryFilters facets={facets} filter={filter} onFilter={onFilter} />
				<LayoutSwitch value={view} onValueChange={props.onView} className="desktop:hidden" />
			</div>
			<ActiveFilters filter={filter} onFilter={onFilter} />
		</div>
	)
}
