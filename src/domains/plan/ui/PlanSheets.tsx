// The Plan's sheets, each opened by state: the meal's sheet from `?meal=`, the add-meal sheet from
// `?sheet=add-meal&date=&slot=&recipe=` (preset by the caller, else dinner tonight or tomorrow; with
// a recipe, it is chosen), and the swap drawer and the move sheet from the screen. A meal that has
// left the plan closes its sheet.

import { useEffect, useEffectEvent } from "react"
import { HoldOpen } from "@/design-system/presence"
import type { Day } from "@/lib/days"
import type { Evening } from "../evenings"
import { findMeal } from "../links"
import type { PlanMeal } from "../rows"
import { addMealDefault } from "../rules"
import type { PlanSearch, PlanSearchPatch } from "../search"
import { AddMealSheet, type MealTargetChoice } from "./AddMealSheet"
import { usePlanHost } from "./context"
import { EveningSheet } from "./Evenings"
import { MoveSheet } from "./MoveSheet"
import { ResolveSheet } from "./ResolveSheet"
import { SwapDrawer } from "./SwapDrawer"

/** The swap drawer or the move sheet, for one meal (its row key), or an evening (a phone's; the desktop
 *  has it beside the list). */
export type Opened = { sheet: "swap" | "move"; key: string } | { sheet: "evening"; day: Day } | null

export function PlanSheets({
	search,
	rows,
	evenings,
	loaded,
	opened,
	closeOpened,
	onSearch,
	onAdded,
}: {
	search: PlanSearch
	rows: PlanMeal[]
	evenings: Evening[]
	/** Today's meals have loaded, so the add sheet's default ("tonight unless taken") is right. */
	loaded: boolean
	/** The swap drawer or the move sheet, opened from the screen for one meal. */
	opened: Opened
	closeOpened(): void
	onSearch(patch: PlanSearchPatch): void
	onAdded(target: MealTargetChoice): void
}) {
	const { today } = usePlanHost()
	// Back from Swap or Move leads to the sheet it was opened from: one sheet at a time.
	const addressed = search.meal ?? search.sheet
	const closeOver = useEffectEvent(closeOpened)
	useEffect(() => {
		if (addressed) closeOver()
	}, [addressed])
	const meal = findMeal(rows, search.meal)
	const row = opened && "key" in opened ? rows.find((r) => r.key === opened.key) : undefined
	const day = opened?.sheet === "evening" ? opened.day : undefined
	const swap = opened?.sheet === "swap" ? row : undefined
	const move = opened?.sheet === "move" ? row : undefined
	const fallback = addMealDefault(
		rows.filter((r) => r.date === today),
		today,
	)
	const adding =
		search.sheet === "add-meal" && (loaded || search.date)
			? {
					initial: {
						date: search.date && search.date >= today ? search.date : fallback.date,
						mealType: search.slot ?? fallback.mealType,
					},
					recipeId: search.recipe,
				}
			: null
	return (
		<>
			<HoldOpen value={meal}>
				{(row) => (
					<ResolveSheet key={row.key} row={row} onClose={() => onSearch({ meal: undefined })} />
				)}
			</HoldOpen>
			<HoldOpen value={evenings.find((evening) => evening.day === day)}>
				{(evening) => <EveningSheet evening={evening} onClose={closeOpened} />}
			</HoldOpen>
			<HoldOpen value={swap?.alternatives.length ? swap : null}>
				{(row) => <SwapDrawer row={row} onClose={closeOpened} />}
			</HoldOpen>
			<HoldOpen value={move && move.status !== "cooked" ? { row: move, rows } : null}>
				{(moving) => <MoveSheet key={moving.row.key} {...moving} onClose={closeOpened} />}
			</HoldOpen>
			<HoldOpen value={adding}>
				{({ initial, recipeId }) => (
					<AddMealSheet
						initial={initial}
						recipeId={recipeId}
						onClose={() =>
							onSearch({ sheet: undefined, date: undefined, slot: undefined, recipe: undefined })
						}
						onAdded={onAdded}
					/>
				)}
			</HoldOpen>
		</>
	)
}
