// A running timer's choices beside Pause, which is on its chip: Add 1 minute and Stop timer (recipe-proto
// v1). Its head says which timer and what is left; it stays open for more minutes.
import { useEffect, useRef } from "react"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { type CookTimer, timerView } from "../machine"
import { placeName, type StepPlace } from "../parts"

export function TimerMenu({
	timer,
	now,
	place,
	onAddMinute,
	onStop,
	onClose,
	onFocusLost,
}: {
	timer: CookTimer
	now: number
	/** Its step; another dish's timer has none here. */
	place?: StepPlace
	onAddMinute: (id: string) => void
	onStop: (id: string) => void
	onClose: () => void
	onFocusLost: () => void
}) {
	const view = timerView(timer, now)
	const lost = useRef(onFocusLost)
	lost.current = onFocusLost
	// Stopped, the timer's chip is not there to take the focus back when the menu has closed.
	useEffect(() => () => lost.current(), [])
	return (
		<AdaptiveMenu
			open
			onOpenChange={(open) => !open && onClose()}
			label={timer.label}
			description={`${place ? `${placeName(place)} · ` : ""}${view.clock} left`}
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
