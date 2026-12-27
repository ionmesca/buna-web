// Edges that more than one screen keeps.

/** A wide window: a row's words, facts and marks stay in one reading width instead of drifting to
 *  opposite sides of the pane (docs/decisions/2026-12-24-plan-reading-width.md). */
export const READING = "desktop:max-w-[45rem]"

/** A desktop list's group header (a day, an aisle): it pins under the page's header over a tint inset
 *  as a row's wash is, so the list has no lines of its own and none runs into the page's edge. */
export const BAND = [
	"desktop:sticky desktop:top-(--header-height) desktop:z-[1] desktop:h-(--band-height) desktop:bg-background",
	"desktop:before:absolute desktop:before:inset-x-sm desktop:before:inset-y-0.5 desktop:before:-z-1 desktop:before:rounded-row desktop:before:bg-bg-band",
	"desktop:before:max-w-[calc(45rem-2*var(--spacing-sm))]",
].join(" ")

/** The same column for a part that already stands inside the page's 16 px margin. */
export const READING_INSET = "desktop:max-w-[calc(45rem-2*var(--spacing-lg))]"
