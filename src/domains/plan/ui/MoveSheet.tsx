// "Move to another day", as native has it (docs/decisions/2026-10-19-plan-move-to-another-day.md):
// the when-bar ("To") preset to where the meal is now, and one button. A meal of several dishes
// moves whole, and the sheet says so. An empty place reads "Move"; a
// place that holds a meal reads "Swap with <that meal>", because a move never overwrites one. The
// meal keeps its groceries either way (the backend's move door carries them). Where it is now, or
// onto a cooked meal, the button rests disabled. The receipt comes from the action; nothing moves
// the person.
import { useState } from "react"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import { mealTypeLabel, type PlanMeal } from "../rows"
import { moveButtonLabel, moveChoice, type Place } from "../rules"
import { usePlanHost } from "./context"
import { WhenBar } from "./WhenBar"

export function MoveSheet({
	row,
	rows,
	onClose,
}: {
	row: PlanMeal
	/** Every meal the Plan has loaded, to tell an empty place from one that holds a meal. */
	rows: PlanMeal[]
	onClose(): void
}) {
	const host = usePlanHost()
	const from: Place = { date: row.date, mealType: row.mealType }
	const [to, setTo] = useState<Place>(from)
	const choice = moveChoice(row.slotId, from, to, rows)
	const ready = choice.kind === "move" || choice.kind === "swap"
	const move = () => {
		void host.run("move_calendar_slots", {
			moves: [
				{
					fromDate: from.date,
					fromMealType: from.mealType,
					toDate: to.date,
					toMealType: to.mealType,
				},
			],
		})
		onClose()
	}
	return (
		<Drawer open onOpenChange={(open) => !open && onClose()}>
			<DrawerContent data-testid="move-sheet" className="pb-xxl">
				<DrawerHeader>
					<DrawerTitle>Move {row.title}</DrawerTitle>
				</DrawerHeader>
				<div className="flex flex-col gap-lg pt-sm pb-xl">
					<WhenBar lead="To" today={host.today} {...to} onChange={setTo} />
					{row.dishCount > 1 ? (
						<DrawerDescription>
							All {row.dishCount} dishes of this {mealTypeLabel(row.mealType).toLowerCase()} move
							together.
						</DrawerDescription>
					) : null}
					{choice.kind === "cooked" ? (
						<DrawerDescription>Cooked meals stay where they are.</DrawerDescription>
					) : null}
					<Button
						variant="affirmative"
						className="w-full rounded-card"
						disabled={!ready}
						onClick={move}
					>
						{moveButtonLabel(choice)}
					</Button>
				</div>
			</DrawerContent>
		</Drawer>
	)
}
