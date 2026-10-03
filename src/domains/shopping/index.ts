/**
 * Shopping and Pantry.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S4. Words: CONTEXT.md.
 */
import { toggleShoppingItem } from "./actions"

/** Every Shopping action, for the catalogue (src/app/catalog.ts). */
export const shoppingActions = [toggleShoppingItem] as const
