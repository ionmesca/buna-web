// The Library's search (native CookbookView header: "Search recipes" over titles, cuisines and tags), the
// funnel and the cookie. On the phone they are a row under the tabs, and List or Grid is behind the room's
// name (library-options.ts); on the desktop they sit in the header, beside that switch.
import { useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { LayoutSwitch } from "@/design-system/components/LayoutSwitch"
import { Icon } from "@/design-system/icons/Icon"
import { FIELD } from "@/design-system/primitives/input"
import type { Facets, LibraryFilter } from "../browse"
import { LibraryFilters } from "./LibraryFilters"
import { SurpriseMe, type SurpriseMeProps } from "./SurpriseMe"

export type LibraryView = "grid" | "list"

/** The ground of a button that is not there yet: still, as the search field beside it. */
const PLACE = "size-(--touch-target) shrink-0 rounded-full bg-muted desktop:size-8"

export interface LibrarySearchFieldProps {
	query: string
	onQuery(query: string): void
	facets: Facets
	filter: LibraryFilter
	onFilter(filter: LibraryFilter): void
	/** Once there are enough recipes to pick from. */
	cookie?: SurpriseMeProps
	/** The recipes are on their way: the funnel and the cookie have their places already. */
	loading?: boolean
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

/** The search field, the door to the filters, and the cookie that picks from what they leave. */
export function LibrarySearchField(props: LibrarySearchFieldProps & { className?: string }) {
	const { facets, filter, onFilter, cookie, loading, className } = props
	const [query, onQuery] = useTyped(props.query, props.onQuery)
	return (
		<>
			<div className={cn("relative min-w-0 flex-1", className)}>
				<span className="pointer-events-none absolute top-1/2 left-md -translate-y-1/2 text-label-secondary">
					<Icon name="search" />
				</span>
				<input
					type="search"
					aria-label="Search recipes"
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
			</div>
			{loading ? (
				<>
					<span aria-hidden className={PLACE} />
					<span aria-hidden className={PLACE} />
				</>
			) : (
				<LibraryFilters facets={facets} filter={filter} onFilter={onFilter} />
			)}
			{cookie ? <SurpriseMe {...cookie} /> : null}
		</>
	)
}

/** The phone's row. */
export function LibraryToolbar(search: LibrarySearchFieldProps) {
	return (
		<div className="flex items-center gap-sm">
			<LibrarySearchField {...search} className="desktop:max-w-[520px]" />
		</div>
	)
}

/** The desktop header's search, filters and List or Grid. */
export function HeaderActions({ view, onView, ...search }: LibraryToolbarProps) {
	return (
		<>
			<LibrarySearchField {...search} className="max-w-80 grow-3" />
			<LayoutSwitch value={view} onValueChange={onView} />
		</>
	)
}
