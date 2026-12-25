// The one zone of the meal's sheet its state needs (ResolveSheet.tsx): the question, or the meal's one
// or two decisions. Everything quieter (Swap, Move, Start cooking, the recipe) is the sheet's card.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button, type ButtonProps } from "@/design-system/primitives/button"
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

/** A decision: the sheet's block button, as wide as the sheet on the desktop too, because the two
 *  stand under each other as equals. */
function Decision({ className, ...props }: ButtonProps) {
	return <Button size="block" className={cn("desktop:w-full", className)} {...props} />
}

function Primary({
	label,
	icon,
	onClick,
}: {
	label: string
	icon?: "done" | "undo"
	onClick(): void
}) {
	return (
		<Decision variant="affirmative" className="gap-sm" onClick={onClick}>
			{icon ? <Icon name={icon} active={icon === "done"} /> : null}
			{label}
		</Decision>
	)
}

type ZoneProps = { row: PlanMeal; close(): void }

const ZONE = "flex flex-col gap-md"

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
		<div className={ZONE}>
			<Prompt>You skipped this</Prompt>
			{isPast || isToday ? (
				<Primary label="Cooked it after all" icon="done" onClick={() => decide("cook", false)} />
			) : (
				<Primary label="Back to plan" icon="undo" onClick={back} />
			)}
			{isToday ? (
				<Button variant="quiet" className="w-full text-subtitle" onClick={back}>
					Back to plan
				</Button>
			) : null}
		</div>
	)
}

function PastZone({ row, close }: ZoneProps) {
	const decide = useDecide(row, close)
	return (
		<div className={ZONE}>
			<Prompt>Did you make this?</Prompt>
			<Primary label="I made it" icon="done" onClick={() => decide("cook", false)} />
			<Decision onClick={() => decide("skip", true)}>Skipped</Decision>
		</div>
	)
}

/** Ahead of its day: no prompt (nothing to ask about a meal still to come), just the decisions. */
function AheadZone({ row, close }: ZoneProps) {
	const host = usePlanHost()
	const decide = useDecide(row, close)
	return (
		<div className={ZONE}>
			{row.status === "planned" && rowState(row, host.today).isToday ? (
				<Primary label="I cooked it already" icon="done" onClick={() => decide("cook", false)} />
			) : null}
			{row.status === "suggested" ? (
				<Primary label="Keep this meal" onClick={() => decide("accept", true)} />
			) : null}
			<Decision onClick={() => decide("skip", true)}>{skipTitle(row)}</Decision>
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
