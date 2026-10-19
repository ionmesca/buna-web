// The Plan's sheets, each opened by state: the meal's sheet from `?meal=`, the add-meal sheet from
// `?sheet=add-meal&date=&slot=&recipe=` (preset by the caller, else dinner tonight or tomorrow; with
// a recipe, it is chosen), and the swap drawer and the move sheet from the screen. A meal that has
// left the plan closes its sheet.

import { findMeal } from "../links"
import type { PlanMeal } from "../rows"
import { addMealDefault } from "../rules"
import type { PlanSearch, PlanSearchPatch } from "../search"
import { AddMealSheet, type MealTargetChoice } from "./AddMealSheet"
import { usePlanHost } from "./context"
import { MoveSheet } from "./MoveSheet"
import { ResolveSheet } from "./ResolveSheet"
import { SwapDrawer } from "./SwapDrawer"

/** The swap drawer or the move sheet, for one meal (its row key). */
export type Opened = { sheet: "swap" | "move"; key: string } | null

export function PlanSheets({
	search,
	rows,
	loaded,
	opened,
	closeOpened,
	onSearch,
	onAdded,
}: {
	search: PlanSearch
	rows: PlanMeal[]
	/** Today's meals have loaded, so the add sheet's default ("tonight unless taken") is right. */
	loaded: boolean
	/** The swap drawer or the move sheet, opened from the screen for one meal. */
	opened: Opened
	closeOpened(): void
	onSearch(patch: PlanSearchPatch): void
	onAdded(target: MealTargetChoice): void
}) {
	const { today } = usePlanHost()
	const meal = findMeal(rows, search.meal)
	const row = opened ? rows.find((r) => r.key === opened.key) : undefined
	const swap = opened?.sheet === "swap" ? row : undefined
	const move = opened?.sheet === "move" ? row : undefined
	const fallback = addMealDefault(
		rows.filter((r) => r.date === today),
		today,
	)
	return (
		<>
			{meal ? <ResolveSheet row={meal} onClose={() => onSearch({ meal: undefined })} /> : null}
			{swap?.alternatives.length ? <SwapDrawer row={swap} onClose={closeOpened} /> : null}
			{move && move.status !== "cooked" ? (
				<MoveSheet key={move.key} row={move} rows={rows} onClose={closeOpened} />
			) : null}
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
