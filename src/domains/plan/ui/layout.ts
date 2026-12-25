// The Plan's shared edges, so the card, the tabs, the bands, the rows and their marks line up.

export { BAND, READING } from "@/design-system/layout"

/** The meal's own sheets keep the page's 20 px margin (native MealResolveSheet, SwapDrawer), so going
 *  from one to the next moves no edge. */
export const MEAL_SHEET = "[--sheet-inset:var(--spacing-xl)]"
