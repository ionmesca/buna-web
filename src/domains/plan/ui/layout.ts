// The Plan's shared edges, so the card, the tabs, the bands, the rows and their marks line up.

/** A wide window: a day's words, facts and marks stay in one reading width (docs/decisions/
 *  2026-12-24-plan-reading-width.md). The bands' ground runs on to the pane's edge. */
export const READING = "desktop:max-w-[55rem]"

/** The meal's own sheets keep the page's 20 px margin (native MealResolveSheet, SwapDrawer), so going
 *  from one to the next moves no edge. */
export const MEAL_SHEET = "[--sheet-inset:var(--spacing-xl)]"
