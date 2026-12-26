// The Library's shared edges: the grid's columns and the rows' margins, for the content and for the
// skeletons that hold its place.
import { cn } from "@/design-system/cn"

/** Phone: two columns, 12 apart and 20 down. Desktop: columns of 190 px and up, growing to about
 *  six across before a wide window gets more of them. */
export const GRID = cn(
	"grid grid-cols-2 gap-x-md gap-y-[20px]",
	"desktop:grid-cols-[repeat(auto-fill,minmax(clamp(190px,(100%-5*var(--spacing-lg))/6,280px),1fr))]",
	// Beside an open recipe, three across.
	"desktop:[.table-cards:has(>[data-open])_&]:@max-[40rem]/main:grid-cols-3",
	"desktop:gap-x-lg desktop:gap-y-xxl",
)

/** The rail of shelves: a snapping row of 156 px cards on the phone, whole columns on the desktop. */
export const RAIL = cn(
	"-mx-xl flex snap-x snap-mandatory scroll-px-xl gap-md overflow-x-auto px-xl pb-xs [scrollbar-width:none]",
	"desktop:mx-0 desktop:grid desktop:overflow-visible desktop:px-0",
	"desktop:grid-cols-[repeat(auto-fill,minmax(clamp(136px,(100%-7*var(--spacing-md))/8,180px),1fr))]",
)
export const SHELF = "w-[156px] shrink-0 snap-start desktop:w-auto"

/** A section's name over it: Collections, Everything. */
export const HEADING = "text-subtitle-strong text-label-primary"

/** Rows run to the phone's edges; on the desktop their wash stands 8 out from the page's margin.
 *  A row drops its lesser facts by the width of this list, not the window's (`@2xl/rows`). The
 *  reading column (design-system/layout.ts) less the 8 the wash keeps from each of its edges. */
export const ROWS = cn(
	"@container/rows flex flex-col max-desktop:-mx-xl desktop:-mx-sm",
	"desktop:max-w-[calc(45rem-2*var(--spacing-sm))]",
)
