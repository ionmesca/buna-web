// The Library's search row (native CookbookView header): "Search recipes" over titles, cuisines and
// tags; Filter with its count; List or Grid (on the desktop the switch sits in the header instead).
// Active filters show as chips under it with Clear.
import { cn } from "@/design-system/cn"
import { Chip } from "@/design-system/components/Chip"
import { IconButton } from "@/design-system/components/IconButton"
import { LayoutSwitch } from "@/design-system/components/LayoutSwitch"
import { Icon } from "@/design-system/icons/Icon"
import { FIELD } from "@/design-system/primitives/input"
import { filterCount, type LibraryFilter, NO_FILTER, TIME_LIMITS, toggleFilter } from "../browse"

export type LibraryView = "grid" | "list"

export interface LibraryToolbarProps {
	query: string
	onQuery(query: string): void
	filter: LibraryFilter
	onFilter(filter: LibraryFilter): void
	onOpenFilters(): void
	view: LibraryView
	onView(view: LibraryView): void
}

function ActiveFilters({ filter, onFilter }: Pick<LibraryToolbarProps, "filter" | "onFilter">) {
	if (filterCount(filter) === 0) return null
	const chip = (key: string, label: string, onToggle: () => void) => (
		<Chip key={key} selected onClick={onToggle}>
			{label}
		</Chip>
	)
	return (
		<div className="flex flex-wrap items-center gap-xs">
			{filter.tags.map((tag) =>
				chip(`t${tag}`, tag, () => onFilter(toggleFilter(filter, "tags", tag))),
			)}
			{filter.maxMinutes.map((minutes) =>
				chip(
					`m${minutes}`,
					TIME_LIMITS.find((limit) => limit.minutes === minutes)?.label ?? `${minutes} min`,
					() => onFilter(toggleFilter(filter, "maxMinutes", minutes)),
				),
			)}
			{filter.cuisines.map((cuisine) =>
				chip(`c${cuisine}`, cuisine, () => onFilter(toggleFilter(filter, "cuisines", cuisine))),
			)}
			<button
				type="button"
				onClick={() => onFilter(NO_FILTER)}
				className="press-scale hover-wash min-h-8 rounded-capsule px-sm text-subtitle-strong text-label-secondary outline-offset-2 pointer-coarse:min-h-(--touch-target)"
			>
				Clear
			</button>
		</div>
	)
}

export function LibraryToolbar(props: LibraryToolbarProps) {
	const { query, onQuery, filter, view } = props
	const count = filterCount(filter)
	return (
		<div className="flex flex-col gap-sm">
			<div className="flex items-center gap-xs">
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
							"h-(--touch-target) pointer-fine:h-9 pl-[calc(var(--spacing-md)*2+1em)] [&::-webkit-search-cancel-button]:hidden",
						)}
					/>
					{query ? (
						<IconButton
							icon="clear"
							aria-label="Clear search"
							size="desktop"
							className="absolute top-1/2 right-xs -translate-y-1/2"
							onClick={() => onQuery("")}
						/>
					) : null}
				</label>
				<IconButton
					icon="filter"
					aria-label={count > 0 ? `Filter, ${count} on` : "Filter"}
					active={count > 0}
					onClick={props.onOpenFilters}
				/>
				<LayoutSwitch value={view} onValueChange={props.onView} className="desktop:hidden" />
			</div>
			<ActiveFilters filter={filter} onFilter={props.onFilter} />
		</div>
	)
}
