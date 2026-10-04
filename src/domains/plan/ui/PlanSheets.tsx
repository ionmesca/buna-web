// The Plan's sheets, each opened by state: the meal's sheet from `?meal=`, the add-meal sheet from
// `?sheet=add-meal&date=&slot=&recipe=` (preset by the caller, else dinner tonight or tomorrow; with
// a recipe, it is chosen), and the swap drawer from the screen. A meal that has left the plan closes its sheet.

import { findMeal } from "../links"
import type { PlanMeal } from "../rows"
import { addMealDefault } from "../rules"
import type { PlanSearch, PlanSearchPatch } from "../search"
import { AddMealSheet, type MealTargetChoice } from "./AddMealSheet"
import { usePlanHost } from "./context"
import { ResolveSheet } from "./ResolveSheet"
import { SwapDrawer } from "./SwapDrawer"

export function PlanSheets({
	search,
	rows,
	loaded,
	swapKey,
	closeSwap,
	onSearch,
	onAdded,
}: {
	search: PlanSearch
	rows: PlanMeal[]
	/** Today's meals have loaded, so the add sheet's default ("tonight unless taken") is right. */
	loaded: boolean
	swapKey: string | null
	closeSwap(): void
	onSearch(patch: PlanSearchPatch): void
	onAdded(target: MealTargetChoice): void
}) {
	const { today } = usePlanHost()
	const meal = findMeal(rows, search.meal)
	const swap = swapKey ? rows.find((r) => r.key === swapKey) : undefined
	const fallback = addMealDefault(
		rows.filter((r) => r.date === today),
		today,
	)
	return (
		<>
			{meal ? <ResolveSheet row={meal} onClose={() => onSearch({ meal: undefined })} /> : null}
			{swap?.alternatives.length ? <SwapDrawer row={swap} onClose={closeSwap} /> : null}
			{search.sheet === "add-meal" && (loaded || search.date) ? (
				<AddMealSheet
					initial={{
						date: search.date && search.date >= today ? search.date : fallback.date,
						mealType: search.slot ?? fallback.mealType,
					}}
					recipeId={search.recipe}
					onClose={() =>
						onSearch({ sheet: undefined, date: undefined, slot: undefined, recipe: undefined })
					}
					onAdded={onAdded}
				/>
			) : null}
		</>
	)
}
