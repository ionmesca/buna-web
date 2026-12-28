// Upcoming as a list (native ThisWeekView › Week): Today, then Upcoming ("Next N days"); a wide
// window lists the same rows under day bands (DayBands). Reaching the end widens the window by a
// week, every time it is reached (a gap week never stops it); a failed widening keeps the rows and
// offers Retry. Shared pieces: GroupHeader and RowList.
import { type ReactNode, useEffect, useRef, useState } from "react"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { SkeletonRow, useSkeletonGrace } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import type { PlanWindow } from "../data"
import { dayDate, dayLabel } from "../days"
import { markDishGroups, movingKey, type PlanMeal } from "../rows"
import { usePlanHost, useShownMeals } from "./context"
import { UpcomingBands } from "./DayBands"
import { MealRow } from "./MealRow"
import { PlanAheadNote } from "./PlanAheadNote"

/** A group's header moves with the list under its own id (`#plan-today`). */
export function GroupHeader({ title, sub, id }: { title: string; sub?: string; id: string }) {
	return (
		<h2
			id={id}
			{...listItem(`#${id}`)}
			className="flex items-baseline gap-sm px-xl pt-md pb-xs desktop:px-lg desktop:pt-sm desktop:pb-1.5"
		>
			<span className="text-section text-label-primary">{title}</span>
			{sub ? <span className="text-subtitle text-label-secondary">{sub}</span> : null}
		</h2>
	)
}

/** Between two groups, from edge to edge (native `divider`); `over` is the id of the group under it. */
export const Divider = ({ over }: { over?: string }) => (
	<hr
		{...(over ? listItem(`#over ${over}`) : null)}
		className="mt-md border-0 border-t border-divider"
	/>
)

export function RowList({
	rows,
	label,
	withDay,
	glow,
}: {
	rows: PlanMeal[]
	label: string
	withDay?: boolean
	glow?: (row: PlanMeal) => number | null
}) {
	return (
		<ul aria-label={label} className="flex flex-col">
			{rows.map((row) => (
				<li key={row.key} {...listItem(movingKey(row))}>
					<MealRow row={row} withDay={withDay} changedAt={glow?.(row) ?? null} />
				</li>
			))}
		</ul>
	)
}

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
	empty,
	bands = false,
	filtered = false,
}: {
	window: PlanWindow
	/** The window's rows after filters, today and upcoming together. */
	rows: PlanMeal[]
	glow?: (row: PlanMeal) => number | null
	/** What shows when nothing is ahead (the zero states). */
	empty: ReactNode
	/** A wide window: day bands instead of the Today and Upcoming groups. */
	bands?: boolean
	/** Filters are on: no empty days and no end note, only the days with matches. */
	filtered?: boolean
}) {
	const { today } = usePlanHost()
	// The "Same dinner" whisper is marked after filtering, so a hidden dish leaves no dangling one.
	const split = {
		today: markDishGroups(rows.filter((r) => r.date === today)),
		upcoming: markDishGroups(rows.filter((r) => r.date > today)),
	}
	const days = new Set(split.upcoming.map((r) => r.date)).size
	useShownMeals([...split.today, ...split.upcoming])
	// Until the window is as wide as it goes, a later meal may still land under the last one.
	const ended = !window.canReach && !window.extending
	// Bands carry their own empty days and plan-ahead note, today alone or filtered.
	if (bands)
		return (
			<UpcomingBands
				today={split.today}
				upcoming={split.upcoming}
				filtered={filtered}
				glow={glow}
				through={window.through}
				ended={ended}
				after={<Reach window={window} />}
			/>
		)
	const { today: now, upcoming } = split
	const last = ended && !filtered ? upcoming.at(-1)?.date : undefined
	const order = [
		...(now.length ? ["#plan-today", ...now.map(movingKey)] : []),
		...(now.length && upcoming.length ? ["#over plan-upcoming"] : []),
		...(upcoming.length ? ["#plan-upcoming", ...upcoming.map(movingKey)] : ["#empty"]),
		...(last ? ["#plan-ahead"] : []),
	]
	return (
		// A week more under the end is drawn as it comes: it is not a change to what is here.
		<ListMotion order={order} scope={window.through} className="flex flex-col pb-xxl">
			{split.today.length ? (
				<section aria-labelledby="plan-today">
					<GroupHeader id="plan-today" title="Today" sub={dayDate(today)} />
					<RowList rows={split.today} label="Today" glow={glow} />
				</section>
			) : null}
			{split.today.length && split.upcoming.length ? <Divider over="plan-upcoming" /> : null}
			{split.upcoming.length ? (
				<section aria-labelledby="plan-upcoming" className="pt-1.5">
					<GroupHeader
						id="plan-upcoming"
						title="Upcoming"
						sub={days <= 1 ? "Next day" : `Next ${days} days`}
					/>
					<RowList rows={split.upcoming} label="Upcoming" glow={glow} />
					<Reach window={window} />
					{last ? <PlanAheadNote after={dayLabel(last, today)} /> : null}
				</section>
			) : (
				<div {...listItem("#empty")}>{empty}</div>
			)}
		</ListMotion>
	)
}
