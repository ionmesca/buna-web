/**
 * Cook mode, timers and Done.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S7. Words: CONTEXT.md.
 *
 * Cook is a lazy room: this file and actions.ts hold metadata only. Handlers load on first use;
 * screens load with their routes, never up front (scripts/check-dist.ts).
 */
import { finishCooking, startCook } from "./actions"

/** Cook's actions, for the catalogue (src/app/catalog.ts). */
export const cookActions = [startCook, finishCooking] as const

export { cookPath, type MealAddress, mealFromSearch } from "./rules"

/** What is left of a cook that was put down for a moment: its pill and its timers. */
export const loadCookInHand = () => import("./ui/CookInHand")

/** Cook mode for a recipe (the /recipes/$recipeId/cook route). */
export { CookScreen, type CookScreenProps } from "./ui/CookScreen"
/** Done (the /recipes/$recipeId/done route): the dish and how it was. */
export { DoneScreen, type DoneScreenProps } from "./ui/DoneScreen"
