/**
 * Cook mode, timers and Done.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S7. Words: CONTEXT.md.
 *
 * Cook is a lazy room: this file and actions.ts hold metadata only. Handlers load on first use;
 * screens load with their routes.
 */
import { lazy } from "react"
import { finishCooking, startCook } from "./actions"

/** Cook's actions, for the catalogue (src/app/catalog.ts). */
export const cookActions = [startCook, finishCooking] as const

/** Cook mode for a recipe (the /recipes/$recipeId/cook route); loads with the route, never up front. */
export const CookScreen = lazy(() => import("./ui/CookScreen"))

/** Done (the /recipes/$recipeId/done route): the tally tag and how it went. */
export const DoneScreen = lazy(() => import("./ui/DoneScreen"))

export { cookPath, type MealAddress, mealFromSearch, readPath } from "./rules"
export type { CookScreenProps } from "./ui/CookScreen"
export type { DoneScreenProps } from "./ui/DoneScreen"
