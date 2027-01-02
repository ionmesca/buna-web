// The meal's own sheet (native MealResolveSheet, recipe-surfaces.md › Resolve sheet): which dish and
// which day, then the one zone its state needs (ResolveZones), then one card with the quieter doors
// in the order native has them: Start cooking (tonight's meal, or a past one nobody marked), Swap,
// Move to another day, View recipe. Remove stays apart and last, as a centred destructive line. A
// cooked meal offers neither Move nor Remove.
// Decisions show at once (optimistic); marking cooked keeps the sheet open, and everything under the
// header changes in place to "How was it?".
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import { useReadyToCook } from "../data"
import { cookHref, recipeHref } from "../links"
import { durationLabel, type PlanMeal, subtitleOf } from "../rows"
import { MOVE_TITLE, removeTitle, rowState } from "../rules"
import { AllergyNote } from "./Allergy"
import { usePlanHost } from "./context"
import { MEAL_SHEET } from "./layout"
import { Morph } from "./Morph"
import { Zone } from "./ResolveZones"

interface Door {
	label: string
	/** The same glyph the meal's menu gives it (rules.ts `mealMenu`). */
	icon: IconName
	onClick(): void
}

function useDoors(row: PlanMeal, close: () => void): Door[] {
	const host = usePlanHost()
	const state = rowState(row, host.today)
	// Tonight is when Cook mode helps, and a past meal nobody marked may still be ahead of the cook.
	const cook =
		state.unconfirmed || (row.status === "planned" && state.isToday) ? cookHref(row) : undefined
	useReadyToCook(cook ? row : undefined)
	const doors: Door[] = []
	if (cook) doors.push({ label: "Start cooking", icon: "play", onClick: () => host.navigate(cook) })
	if (state.canSwap)
		doors.push({
			label: "Swap this meal",
			icon: "swap",
			onClick: () => {
				close()
				host.openSwap(row)
			},
		})
	if (row.status !== "cooked")
		doors.push({
			label: MOVE_TITLE,
			icon: "plan",
			onClick: () => {
				close()
				host.openMove(row)
			},
		})
	if (recipeHref(row))
		doors.push({ label: "View recipe", icon: "bookOpen", onClick: () => host.openRecipe(row) })
	return doors
}

function Remove({ row, close }: { row: PlanMeal; close(): void }) {
	const host = usePlanHost()
	return (
		<Button
			variant="destructive"
			className="mx-auto text-subtitle"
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
	)
}

function Body({ row, close }: { row: PlanMeal; close(): void }) {
	const doors = useDoors(row, close)
	return (
		<div className="flex flex-col gap-xl">
			<AllergyNote row={row} />
			<Zone row={row} close={close} />
			{doors.length ? (
				<DrawerSection>
					{doors.map((door) => (
						<Button
							key={door.label}
							variant="row"
							className="px-lg text-subtitle"
							onClick={door.onClick}
						>
							{door.label}
							<Icon name={door.icon} className="text-label-secondary" />
						</Button>
					))}
				</DrawerSection>
			) : null}
			{row.status !== "cooked" ? <Remove row={row} close={close} /> : null}
		</div>
	)
}

export function ResolveSheet({ row: live, onClose }: { row: PlanMeal; onClose(): void }) {
	const host = usePlanHost()
	// Closing, the sheet leaves as it was: the decision that closed it is already on the Plan behind
	// it, and must not turn this sheet into "You skipped this" on its way out.
	const [leaving, setLeaving] = useState<PlanMeal | null>(null)
	const row = leaving ?? live
	const close = () => {
		setLeaving(live)
		onClose()
	}
	const time = durationLabel(row.totalMinutes)
	const subtitle = [subtitleOf(row, host.today, true), time].filter(Boolean).join(" · ")
	return (
		<Drawer open onOpenChange={(open) => !open && close()}>
			<DrawerContent data-testid="resolve-sheet" size="narrow" className={MEAL_SHEET}>
				{/* The photo, the words and the ✕ share one middle line, as on native. */}
				<DrawerHeader className="items-center py-xs *:first:pt-0 *:data-[slot=drawer-close]:m-0">
					<div className="flex items-center gap-md">
						<Thumb
							src={row.imageUrl}
							alt=""
							pale={row.drawn}
							size={56}
							className={cn(
								"transition-[opacity,filter] duration-(--dur-color) ease-out",
								rowState(row, host.today).recedes && "opacity-55 grayscale-60",
							)}
						/>
						<div className="flex min-w-0 flex-col gap-xs">
							<DrawerTitle>{row.title}</DrawerTitle>
							<DrawerDescription>{subtitle}</DrawerDescription>
						</div>
					</div>
				</DrawerHeader>
				<Morph id={row.status}>
					<Body row={row} close={close} />
				</Morph>
			</DrawerContent>
		</Drawer>
	)
}
