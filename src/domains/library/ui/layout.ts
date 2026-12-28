// The Library's shared edges: the grid's columns and the rows' margins, for the content and for the
// skeletons that hold its place.
import { cn } from "@/design-system/cn"

/** Phone: two columns, 12 apart and 20 down. Desktop: columns of 190 px and up, growing to about
 *  six across before a wide window gets more of them. */
export const GRID = cn(
	"grid grid-cols-2 gap-x-md gap-y-[20px]",
	"desktop:grid-cols-[repeat(auto-fill,minmax(clamp(190px,(100%-5*var(--spacing-lg))/6,280px),1fr))]",
	// Beside an open card (a recipe, the cookie), three across.
	"desktop:[.table-cards:has(>:is([data-open],[data-rest]))_&]:@max-[40rem]/main:grid-cols-3",
	"desktop:gap-x-lg desktop:gap-y-xxl",
)

/** Collections: the recipes' own columns, whole cards on the phone too. */
export const SHELVES = GRID

/** A row over the grid (On the way, Quick tonight): one line of cards from edge to edge of the page, which
 *  slides under a finger. The card that is cut off says there are more. */
export const ROW = cn(
	"no-scrollbar -mx-xl flex snap-x scroll-px-xl gap-md overflow-x-auto px-xl py-xs -my-xs",
	"desktop:-mx-lg desktop:snap-none desktop:gap-lg desktop:px-lg",
)
export const ROW_CARD = "w-48 shrink-0 snap-start"

/** A section's name over it: Collections, Everything. */
export const HEADING = "text-section text-label-primary"

/** Rows run to the phone's edges; on the desktop their wash stands 8 out from the page's margin.
 *  A row drops its lesser facts by the width of this list, not the window's (`@2xl/rows`). The
 *  reading column (design-system/layout.ts) less the 8 the wash keeps from each of its edges. */
export const ROWS = cn(
	"@container/rows flex flex-col max-desktop:-mx-xl desktop:-mx-sm",
	"desktop:max-w-[calc(45rem-2*var(--spacing-sm))]",
)
