// The meal's own sheet (native MealResolveSheet, recipe-surfaces.md › Resolve sheet): which dish,
// which day, then the one zone its state needs. Ahead: I cooked it already (planned today), Keep
// this meal (suggested), Skip, Swap. Past and undecided: "Did you make this?". Skipped: "You skipped
// this". Cooked: "How was it?" (FeedbackControl). Then View recipe, and Remove apart (not cooked).
// Decisions show at once (optimistic); marking cooked keeps the sheet open on the feedback zone.
import type { ReactNode } from "react"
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
import { cookHref, recipeHref } from "../links"
import { durationLabel, type PlanMeal, subtitleOf } from "../rows"
import { removeTitle, rowState, skipTitle } from "../rules"
import { usePlanHost } from "./context"
import { FeedbackControl } from "./FeedbackControl"

type Act = "accept" | "skip" | "cook" | "uncook"

function Prompt({ children }: { children: ReactNode }) {
	return (
		<p role="status" className="text-row-title text-label-primary">
			{children}
		</p>
	)
}

function useDecide(row: PlanMeal, close: () => void) {
	const host = usePlanHost()
	return (action: Act, dismiss: boolean) => {
		void host.run("set_slot_status", {
			slotIds: [row.slotId],
			action,
			...(row.dishId ? { dishId: row.dishId } : {}),
		})
		if (dismiss) close()
	}
}

function Primary({ label, onClick }: { label: string; onClick(): void }) {
	return (
		<Button variant="affirmative" className="w-full rounded-card" onClick={onClick}>
			<Icon name="done" active />
			{label}
		</Button>
	)
}

type ZoneProps = { row: PlanMeal; close(): void }

function CookedZone({ row, close }: ZoneProps) {
	const host = usePlanHost()
	const decide = useDecide(row, close)
	return (
		<FeedbackControl
			quietTitle="Didn't cook it"
			onQuiet={() => decide("uncook", false)}
			onSave={(sentiment, note) => {
				if (sentiment || note)
					void host.run("save_cook_feedback", {
						slotId: row.slotId,
						sentiment: sentiment ?? "none",
						...(note ? { note } : {}),
						...(row.dishId ? { dishId: row.dishId } : {}),
					})
				close()
			}}
		/>
	)
}

function SkippedZone({ row, close }: ZoneProps) {
	const host = usePlanHost()
	const decide = useDecide(row, close)
	return (
		<div className="flex flex-col gap-md">
			<Prompt>You skipped this</Prompt>
			<Primary label="Cooked it after all" onClick={() => decide("cook", false)} />
			{rowState(row, host.today).isPast ? null : (
				<Button variant="quiet" className="w-full" onClick={() => decide("accept", true)}>
					Back to plan
				</Button>
			)}
		</div>
	)
}

function PastZone({ row, close }: ZoneProps) {
	const host = usePlanHost()
	const decide = useDecide(row, close)
	const cook = cookHref(row)
	return (
		<div className="flex flex-col gap-md">
			<Prompt>Did you make this?</Prompt>
			<Primary label="I made it" onClick={() => decide("cook", false)} />
			<Button className="w-full rounded-card" onClick={() => decide("skip", true)}>
				Skipped
			</Button>
			{cook ? (
				<Button variant="quiet" className="w-full" onClick={() => host.navigate(cook)}>
					Start cooking
				</Button>
			) : null}
		</div>
	)
}

/** Ahead of its day: no prompt (nothing to ask about a meal still to come), just the verbs. */
function AheadZone({ row, close }: ZoneProps) {
	const host = usePlanHost()
	const decide = useDecide(row, close)
	const state = rowState(row, host.today)
	return (
		<div className="flex flex-col gap-md">
			{row.status === "planned" && state.isToday ? (
				<Primary label="I cooked it already" onClick={() => decide("cook", false)} />
			) : null}
			{row.status === "suggested" ? (
				<Button
					variant="affirmative"
					className="w-full rounded-card"
					onClick={() => decide("accept", true)}
				>
					Keep this meal
				</Button>
			) : null}
			<Button className="w-full rounded-card" onClick={() => decide("skip", true)}>
				{skipTitle(row)}
			</Button>
			{state.canSwap ? (
				<Button
					variant="quiet"
					className="w-full"
					onClick={() => {
						close()
						host.openSwap(row)
					}}
				>
					Swap this meal
				</Button>
			) : null}
		</div>
	)
}

function Zone({ row, close }: ZoneProps) {
	const { today } = usePlanHost()
	if (row.status === "cooked") return <CookedZone row={row} close={close} />
	if (row.status === "skipped") return <SkippedZone row={row} close={close} />
	if (rowState(row, today).isPast) return <PastZone row={row} close={close} />
	return <AheadZone row={row} close={close} />
}

export function ResolveSheet({ row, onClose }: { row: PlanMeal; onClose(): void }) {
	const host = usePlanHost()
	const state = rowState(row, host.today)
	const recipe = recipeHref(row)
	const time = durationLabel(row.totalMinutes)
	const subtitle = [subtitleOf(row, host.today, true), time].filter(Boolean).join(" · ")
	return (
		<Drawer open onOpenChange={(open) => !open && onClose()}>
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
				<Zone key={row.status} row={row} close={onClose} />
				{recipe || row.status !== "cooked" ? (
					<DrawerSection>
						{recipe ? (
							<Button variant="row" onClick={() => host.navigate(recipe)}>
								View recipe
								<Icon name="chevronRight" className="text-label-secondary" />
							</Button>
						) : null}
						{row.status !== "cooked" ? (
							<Button
								variant="row"
								className="text-error-ink"
								onClick={() => {
									void host.run("remove_slot", {
										slotId: row.slotId,
										...(row.dishId ? { dishId: row.dishId } : {}),
										date: row.date,
									})
									onClose()
								}}
							>
								{removeTitle(row)}
								<Icon name="delete" />
							</Button>
						) : null}
					</DrawerSection>
				) : null}
			</DrawerContent>
		</Drawer>
	)
}
