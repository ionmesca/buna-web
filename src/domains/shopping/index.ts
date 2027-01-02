/**
 * Shopping and Pantry.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S4. Words: CONTEXT.md.
 */
import * as actions from "./actions"

/** Every Shopping action, for the catalogue (src/app/catalog.ts). */
export const shoppingActions = [
	actions.toggleShoppingItem,
	actions.haveShoppingItem,
	actions.tickSharedItem,
	actions.addShoppingItem,
	actions.deleteShoppingItem,
	actions.clearCheckedShoppingItems,
	actions.clearCheckedItems,
	actions.checkShoppingItems,
	actions.removeShoppingItems,
	actions.setShoppingGrouping,
	actions.pantryOut,
	actions.addPantryItems,
	actions.updatePantryItem,
	actions.removePantryItem,
	actions.openAddItem,
	actions.openAddPantry,
	actions.openFromRecipe,
] as const

export {
	parseShoppingSearch,
	patchShoppingSearch,
	type ShoppingSearch,
	type ShoppingTab,
} from "./search"
/** How many lines wait on a list nobody has ticked anything on, for the Plan before the first dinner. */
export { FreshList } from "./ui/FreshList"
export { SharedListScreen } from "./ui/SharedListScreen"
export { ShoppingCount } from "./ui/ShoppingCount"
export { ShoppingScreen, type ShoppingScreenProps } from "./ui/ShoppingScreen"
/** What is still to buy for one recipe, for the evening beside the Plan. */
export { ToBuy, type ToBuyProps } from "./ui/ToBuy"
