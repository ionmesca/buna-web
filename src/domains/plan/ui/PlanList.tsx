// Upcoming as a list of days (DayList). Reaching its end widens the window by a week, every time it is
// reached (a gap week never stops it); a failed widening keeps the rows and offers Retry.
import { useEffect, useRef, useState } from "react"
import { SkeletonRow, useSkeletonGrace } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import type { PlanWindow } from "../data"
import type { PlanMeal } from "../rows"
import { usePlanHost, useShownMeals } from "./context"
import { UpcomingDays } from "./DayList"

/** The quiet ask for more: the agent plans the days ahead (native "Let's plan your week", worded
 *  for a rolling horizon, never a week). */
export function PlanAheadLink() {
	const { askAgent, ownAgent } = usePlanHost()
	if (!askAgent) return null
	return (
		<button
			type="button"
			onClick={askAgent}
			className="mx-auto cursor-pointer text-subtitle text-action-ordinary underline underline-offset-2"
		>
			{ownAgent ? "Plan ahead" : "Ask Buna to plan ahead"}
		</button>
	)
}

/** A widening that failed and rolled back: the rows stay, and Retry asks again. */
export function ReachFailed({ retry }: { retry(): void }) {
	return (
		<div className="flex items-center justify-between gap-md px-xl py-md" role="status">
			<span className="text-subtitle text-label-secondary">Couldn't load more days</span>
			<Button size="sm" onClick={retry}>
				Retry
			</Button>
		</div>
	)
}

/** Under the last row: reaching it asks for another week, again whenever a new window lands. */
function Reach({ window }: { window: PlanWindow }) {
	const ref = useRef<HTMLDivElement>(null)
	const { reach, canReach, extending, reachFailed, through } = window
	const live = canReach && !extending && !reachFailed
	// Whether the person scrolled down to the end and is waiting there. A short Plan has its end in
	// view already, and widening it there is quiet (native shows nothing while a week loads); only
	// someone who scrolled down for more gets a placeholder row, and only if it is slow.
	const [waiting, setWaiting] = useState(false)
	const slow = useSkeletonGrace(extending && waiting)
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new `through` re-arms the sentinel
	useEffect(() => {
		const sentinel = ref.current
		if (!sentinel || !live) return
		// The first answer says where the end is now: still in view keeps whoever was waiting there
		// waiting. A later answer that brings it in is a scroll; one that takes it out, a scroll away.
		let armed = false
		const observer = new IntersectionObserver((entries) => {
			const inView = entries.some((entry) => entry.isIntersecting)
			if (armed || !inView) setWaiting(inView)
			if (inView) reach()
			armed = true
		})
		observer.observe(sentinel)
		return () => observer.disconnect()
	}, [live, reach, through])
	const retry = () => {
		setWaiting(true) // whoever asks again is waiting for it
		reach()
	}
	if (reachFailed) return <ReachFailed retry={retry} />
	return (
		<>
			{slow ? (
				<div className="px-xl" aria-hidden="true">
					<SkeletonRow />
				</div>
			) : null}
			<div ref={ref} className="h-px" aria-hidden="true" data-testid="plan-reach" />
		</>
	)
}

export function PlanList({
	window,
	rows,
	glow,
	filtered = false,
}: {
	window: PlanWindow
	/** The window's rows after filters, today and upcoming together. */
	rows: PlanMeal[]
	glow?: (row: PlanMeal) => number | null
	/** Filters are on: no empty days and no end note, only the days with matches. */
	filtered?: boolean
}) {
	useShownMeals(rows)
	return (
		<UpcomingDays
			rows={rows}
			filtered={filtered}
			glow={glow}
			through={window.through}
			// Until the window is as wide as it goes, a later meal may still land under the last one.
			ended={!window.canReach && !window.extending}
			after={<Reach window={window} />}
		/>
	)
}
