// A running timer's two choices, Add 1 minute and Stop timer (recipe-proto v1). Its head says which
// timer and what is left; it stays open for more minutes.
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { type CookTimer, timerView } from "../machine"

export function TimerMenu({
	timer,
	now,
	step,
	onAddMinute,
	onStop,
	onClose,
}: {
	timer: CookTimer
	now: number
	/** Its step, from 1; another dish's timer has none here. */
	step?: number
	onAddMinute: (id: string) => void
	onStop: (id: string) => void
	onClose: () => void
}) {
	return (
		<AdaptiveMenu
			open
			onOpenChange={(open) => !open && onClose()}
			label={timer.label}
			description={`${step ? `Step ${step} · ` : ""}${timerView(timer, now).clock} left`}
			side="top"
			sections={[
				{
					rows: [
						{
							label: "Add 1 minute",
							icon: "add",
							stays: true,
							onSelect: () => onAddMinute(timer.id),
						},
						{ label: "Stop timer", icon: "stop", onSelect: () => onStop(timer.id) },
					],
				},
			]}
		/>
	)
}
