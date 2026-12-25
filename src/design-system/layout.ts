// Edges that more than one screen keeps.

/** A wide window: a row's words, facts and marks stay in one reading width instead of drifting to
 *  opposite sides of the pane (docs/decisions/2026-12-24-plan-reading-width.md). */
export const READING = "desktop:max-w-[55rem]"
/** The same column for a part that already stands inside the page's 16 px margin. */
export const READING_INSET = "desktop:max-w-[calc(55rem-2*var(--spacing-lg))]"
