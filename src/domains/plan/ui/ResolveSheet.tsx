// The meal's own sheet (native MealResolveSheet, recipe-surfaces.md › Resolve sheet): which dish,
// which day, then the one zone its state needs. Ahead: I cooked it already and Start cooking
// (planned today), Keep this meal (suggested), Skip, Swap. Past and undecided: "Did you make this?". Skipped: "You skipped
// this", with Cooked it after all only once its day has come. Cooked: "How was it?"
// (FeedbackControl). Then Move to another day, View recipe, and Remove apart below it, as a
// centred destructive line (neither Move nor Remove on a cooked meal).
// Decisions show at once (optimistic); marking cooked keeps the sheet open on the feedback zone.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import { recipeHref } from "../links"
import { durationLabel, type PlanMeal, subtitleOf } from "../rows"
import { MOVE_TITLE, removeTitle, rowState } from "../rules"
import { usePlanHost } from "./context"
import { Zone } from "./ResolveZones"

export function ResolveSheet({ row: live, onClose }: { row: PlanMeal; onClose(): void }) {
	const host = usePlanHost()
	// Closing, the sheet leaves at once and as it was: the decision that closed it is already on the
	// Plan behind it, and must not turn this sheet into "You skipped this" on its way out.
	const [leaving, setLeaving] = useState<PlanMeal | null>(null)
	const row = leaving ?? live
	const close = () => {
		setLeaving(live)
		onClose()
	}
	const state = rowState(row, host.today)
	const recipe = recipeHref(row)
	const time = durationLabel(row.totalMinutes)
	const subtitle = [subtitleOf(row, host.today, true), time].filter(Boolean).join(" · ")
	return (
		<Drawer open={!leaving} onOpenChange={(open) => !open && close()}>
			<DrawerContent data-testid="resolve-sheet" className="pb-xxl">
				<DrawerHeader>
					<div className="flex items-center gap-md">
						<Thumb
							src={row.imageUrl}
							alt=""
							dish={row.title}
							size={56}
							className={cn(state.recedes && "opacity-55 grayscale-60")}
						/>
						<div className="flex min-w-0 flex-col gap-xs">
							<DrawerTitle>{row.title}</DrawerTitle>
							<DrawerDescription>{subtitle}</DrawerDescription>
						</div>
					</div>
				</DrawerHeader>
				<Zone key={row.status} row={row} close={close} />
				{row.status !== "cooked" ? (
					<Button
						variant="quiet"
						className="w-full"
						onClick={() => {
							close()
							host.openMove(row)
						}}
					>
						{MOVE_TITLE}
					</Button>
				) : null}
				{recipe ? (
					<DrawerSection>
						<Button variant="row" onClick={() => host.openRecipe(row)}>
							View recipe
							<Icon name="chevronRight" className="text-label-secondary" />
						</Button>
					</DrawerSection>
				) : null}
				{row.status !== "cooked" ? (
					<Button
						variant="destructive"
						className="mx-auto mt-sm"
						onClick={() => {
							void host.run("remove_slot", {
								slotId: row.slotId,
								...(row.dishId ? { dishId: row.dishId } : {}),
								date: row.date,
							})
							close()
						}}
					>
						<Icon name="delete" />
						{removeTitle(row)}
					</Button>
				) : null}
			</DrawerContent>
		</Drawer>
	)
}
