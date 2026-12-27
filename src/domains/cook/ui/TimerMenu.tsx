// A running timer's choices: Pause or Resume, Add 1 minute and Stop timer (recipe-proto v1). Its head says which
// timer and what is left; it stays open for more minutes.
import { useEffect, useRef } from "react"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { type CookTimer, timerView } from "../machine"

export function TimerMenu({
	timer,
	now,
	step,
	onPause,
	onResume,
	onAddMinute,
	onStop,
	onClose,
	onFocusLost,
}: {
	timer: CookTimer
	now: number
	/** Its step, from 1; another dish's timer has none here. */
	step?: number
	onPause: (id: string) => void
	onResume: (id: string) => void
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
			description={`${step ? `Step ${step} · ` : ""}${view.clock} left`}
			side="top"
			sections={[
				{
					rows: [
						view.paused
							? { label: "Resume", icon: "play", onSelect: () => onResume(timer.id) }
							: { label: "Pause", icon: "pause", onSelect: () => onPause(timer.id) },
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
