// The one zone of the meal's sheet its state needs (ResolveSheet.tsx): the question, or the verbs.
import type { ReactNode } from "react"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { cookHref } from "../links"
import type { PlanMeal } from "../rows"
import { rowState, skipTitle } from "../rules"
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

function Primary({
	label,
	icon = "done",
	onClick,
}: {
	label: string
	icon?: "done" | "undo"
	onClick(): void
}) {
	return (
		<Button variant="affirmative" className="w-full rounded-card" onClick={onClick}>
			<Icon name={icon} active={icon === "done"} />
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

/** A meal still to come cannot have been cooked: ahead, Back to plan is the one verb. */
function SkippedZone({ row, close }: ZoneProps) {
	const host = usePlanHost()
	const decide = useDecide(row, close)
	const { isPast, isToday } = rowState(row, host.today)
	const back = () => decide("accept", true)
	return (
		<div className="flex flex-col gap-md">
			<Prompt>You skipped this</Prompt>
			{isPast || isToday ? (
				<Primary label="Cooked it after all" onClick={() => decide("cook", false)} />
			) : (
				<Primary label="Back to plan" icon="undo" onClick={back} />
			)}
			{isToday ? (
				<Button variant="quiet" className="w-full" onClick={back}>
					Back to plan
				</Button>
			) : null}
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
	const cook = cookHref(row)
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
			{/* Tonight is when Cook mode helps (yesterday's undecided meal offers it too). */}
			{cook && row.status === "planned" && state.isToday ? (
				<Button variant="quiet" className="w-full" onClick={() => host.navigate(cook)}>
					Start cooking
				</Button>
			) : null}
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

export function Zone({ row, close }: ZoneProps) {
	const { today } = usePlanHost()
	if (row.status === "cooked") return <CookedZone row={row} close={close} />
	if (row.status === "skipped") return <SkippedZone row={row} close={close} />
	if (rowState(row, today).isPast) return <PastZone row={row} close={close} />
	return <AheadZone row={row} close={close} />
}
