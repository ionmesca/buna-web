// The Library's search and filters (native CookbookView header): "Search recipes" over titles, cuisines
// and tags. On the phone they are a row under the title, with List or Grid; on the desktop they sit in
// the header, beside that switch. What applies shows as chips above the recipes.
import { useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { LayoutSwitch } from "@/design-system/components/LayoutSwitch"
import { Icon } from "@/design-system/icons/Icon"
import { FIELD } from "@/design-system/primitives/input"
import type { LibraryFilter } from "../browse"
import { ActionLink } from "./ActionLink"
import { ActiveFilters, LibraryFilters } from "./LibraryFilters"

export type LibraryView = "grid" | "list"

export interface LibrarySearchFieldProps {
	query: string
	onQuery(query: string): void
	/** What the Library holds to filter by. */
	facets: { tags: string[]; cuisines: string[] }
	filter: LibraryFilter
	onFilter(filter: LibraryFilter): void
}

export interface LibraryToolbarProps extends LibrarySearchFieldProps {
	view: LibraryView
	onView(view: LibraryView): void
}

/** What is typed, shown at once. The query lives in the address, whose answer comes back a moment later:
 *  a field that showed only that would lose the letters typed in between. */
function useTyped(query: string, onQuery: (query: string) => void) {
	const [typed, setTyped] = useState(query)
	/** Handed over and not heard back yet, oldest first. */
	const sent = useRef<string[]>([])
	useLayoutEffect(() => {
		const answered = sent.current.indexOf(query)
		if (answered >= 0) sent.current.splice(0, answered + 1)
		else {
			// Changed by something else: Back, a cleared search.
			sent.current = []
			setTyped(query)
		}
	}, [query])
	const type = (next: string) => {
		sent.current = next === query ? [] : [...sent.current, next]
		setTyped(next)
		onQuery(next)
	}
	return [typed, type] as const
}

/** The search field and the door to the filters. */
export function LibrarySearchField(props: LibrarySearchFieldProps & { className?: string }) {
	const { facets, filter, onFilter, className } = props
	const [query, onQuery] = useTyped(props.query, props.onQuery)
	return (
		<>
			<label className={cn("relative min-w-0 flex-1", className)}>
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
		</>
	)
}

/** The row under the title, and what applies under it. */
export function LibraryToolbar({ view, onView, ...search }: LibraryToolbarProps) {
	return (
		<div className="flex flex-col gap-sm">
			<div className="flex items-center gap-sm">
				<LibrarySearchField {...search} className="desktop:max-w-[520px]" />
				<LayoutSwitch value={view} onValueChange={onView} className="desktop:hidden" />
			</div>
			<ActiveFilters filter={search.filter} onFilter={search.onFilter} />
		</div>
	)
}

/** The Activity door (native's history button in the Library's top bar). */
function ActivityLink() {
	return (
		<ActionLink
			href="/library/activity"
			action="open_activity"
			aria-label="Activity"
			data-tip=""
			className="press-scale hover-wash grid size-(--touch-target) shrink-0 place-items-center rounded-full text-label-secondary pointer-fine:size-(--icon-button)"
		>
			<Icon name="history" />
		</ActionLink>
	)
}

/** The desktop header's search, filters and List or Grid, then the Activity door. Phones keep all but
 *  the door in the row under the title. */
export function HeaderActions({
	desktop,
	tools,
}: {
	desktop: boolean
	tools: LibraryToolbarProps
}) {
	const { view, onView, ...search } = tools
	return (
		<>
			{desktop ? (
				<>
					<LibrarySearchField {...search} className="max-w-80 grow-3" />
					<LayoutSwitch value={view} onValueChange={onView} />
				</>
			) : null}
			<ActivityLink />
		</>
	)
}
