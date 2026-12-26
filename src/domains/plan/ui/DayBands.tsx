// Upcoming and History on a wide window (web prototype planUpcoming, planHistory and mealRowD): one
// sticky band per day (name, date, dish count, a + to add a meal that day) over one-line rows. Upcoming
// shows the next six days (an empty one as a quiet "Add a meal"), then the days with meals, and ends on
// a calendar and the ask to plan ahead. Filtered, only days with matches. A phone: PlanList.

import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { Icon } from "@/design-system/icons/Icon"
import { type Day, dayDate, dayLabel, monthDay, relativeDay } from "../days"
import { movingKey, type PlanMeal } from "../rows"
import { bandDays, byDay } from "./band-days"
import { usePlanHost } from "./context"
import { BAND, READING } from "./layout"
import { MealRow } from "./MealRow"
import { PlanAheadNote } from "./PlanAheadNote"

const GUTTER = "pl-lg" // a band's words, an empty day and the end note start where a row's do

function DayBand({
	id,
	title,
	sub,
	count,
	day,
	level = "h3",
}: {
	id: string
	title: string
	sub: string
	count?: number
	/** The day a meal is added on from the band's +. */
	day?: Day
	level?: "h2" | "h3"
}) {
	const host = usePlanHost()
	const Heading = level
	return (
		<div {...listItem(`#${id}`)} className={cn("group/band", BAND)}>
			{/* The same lanes as a row (MealRow): the count ends where the times end, and the + stands
			    over the status circles. */}
			<div className={cn("flex h-full items-center pr-md", GUTTER, READING)}>
				<Heading id={id} className="flex min-w-0 flex-1 items-baseline gap-sm truncate">
					<span className="text-subtitle-strong text-label-primary">{title}</span>
					<span className="text-subtitle text-label-secondary">{sub}</span>
				</Heading>
				<span data-end="count" className="tabular shrink-0 text-subtitle text-label-secondary">
					{count ? (count === 1 ? "1 dish" : `${count} dishes`) : null}
				</span>
				<span className="ml-[calc(var(--spacing-xs)+var(--icon-button)+var(--spacing-md))] grid size-6 shrink-0 place-items-center">
					{day ? (
						<IconButton
							icon="add"
							size="desktop"
							shape="chip"
							aria-label={`Add a meal on ${title}`}
							onClick={() => host.openAddMeal({ date: day })}
							className="size-6 text-label-secondary hover:text-label-primary pointer-fine:opacity-0 pointer-fine:group-hover/band:opacity-100 pointer-fine:focus-visible:opacity-100"
						/>
					) : null}
				</span>
			</div>
		</div>
	)
}

function DayRows({ rows, label, glow }: { rows: PlanMeal[]; label: string; glow?: Glow }) {
	return (
		<ul aria-label={label} className="flex flex-col py-xs">
			{rows.map((row) => (
				<li key={row.key} {...listItem(movingKey(row))}>
					<MealRow row={row} dense changedAt={glow?.(row) ?? null} />
				</li>
			))}
		</ul>
	)
}

function EmptyDay({ day, title }: { day: Day; title: string }) {
	const host = usePlanHost()
	return (
		<p
			{...listItem(`#empty ${day}`)}
			className={cn("flex h-11 items-center gap-md text-subtitle", GUTTER)}
		>
			<span aria-hidden="true" className="w-5 shrink-0 @lg/plan:w-28" />
			<button
				type="button"
				aria-label={`Add a meal on ${title}`}
				onClick={() => host.openAddMeal({ date: day })}
				className="flex cursor-pointer items-center gap-md text-label-secondary hover:text-label-primary"
			>
				<span className="grid size-7 shrink-0 place-items-center rounded-full border border-dashed border-separator">
					<Icon name="add" size="sm" />
				</span>
				Add a meal
			</button>
		</p>
	)
}

type Glow = (row: PlanMeal) => number | null

/** What is where, for ListMotion: each day's band, then its meals or its empty line. */
const bandOrder = (id: string, day: Day, rows: PlanMeal[]) => [
	`#${id}`,
	...(rows.length ? rows.map(movingKey) : [`#empty ${day}`]),
]

export function UpcomingBands({
	today: todayRows,
	upcoming,
	filtered,
	glow,
	after,
	ended,
	through,
}: {
	/** The last day loaded: another week is drawn as it comes, without moving in. */
	through: Day
	today: PlanMeal[]
	upcoming: PlanMeal[]
	filtered: boolean
	glow?: Glow
	after: ReactNode // under the last day: widening the window, or its Retry
	/** The Plan has looked all the way out: the list has an end to show. */
	ended: boolean
}) {
	const { today } = usePlanHost()
	const meals = byDay(upcoming)
	const days = bandDays(today, meals, filtered)
	const last = ended && !filtered ? days.at(-1) : undefined
	const showsToday = todayRows.length > 0 || !filtered
	const order = [
		...(showsToday ? bandOrder("plan-today", today, todayRows) : []),
		...days.flatMap((day) => bandOrder(`plan-band-${day}`, day, meals.get(day) ?? [])),
		...(last ? ["#plan-ahead"] : []),
	]
	return (
		<ListMotion order={order} scope={through} className="@container/plan flex flex-col pb-xxl">
			{showsToday ? (
				<section aria-labelledby="plan-today">
					<DayBand
						id="plan-today"
						level="h2"
						title="Today"
						sub={dayDate(today)}
						count={todayRows.length}
						day={today}
					/>
					{todayRows.length ? (
						<DayRows rows={todayRows} label="Today" glow={glow} />
					) : (
						<EmptyDay day={today} title="Today" />
					)}
				</section>
			) : null}
			<section aria-labelledby="plan-upcoming">
				<h2 id="plan-upcoming" className="sr-only">
					Upcoming
				</h2>
				{days.map((day) => {
					// "Wednesday · 7 October" within the week, "Tue 20 October" beyond it.
					const title = dayLabel(day, today)
					const rows = meals.get(day) ?? []
					return (
						<section key={day} aria-labelledby={`plan-band-${day}`}>
							<DayBand
								id={`plan-band-${day}`}
								title={title}
								sub={title === relativeDay(day, today) ? monthDay(day) : ""}
								count={rows.length}
								day={day}
							/>
							{rows.length ? (
								<DayRows rows={rows} label={title} glow={glow} />
							) : (
								<EmptyDay day={day} title={title} />
							)}
						</section>
					)
				})}
				{after}
				{last ? <PlanAheadNote after={dayLabel(last, today)} /> : null}
			</section>
		</ListMotion>
	)
}

/** History on a wide window: the same bands, newest day first. */
export function HistoryBands({
	days,
}: {
	days: Array<{ date: Day; title: string; subtitle: string; meals: PlanMeal[] }>
}) {
	const order = days.flatMap((day) => bandOrder(`plan-day-${day.date}`, day.date, day.meals))
	return (
		<ListMotion order={order} className="@container/plan flex flex-col pb-xxl">
			{days.map((day) => (
				<section key={day.date} aria-labelledby={`plan-day-${day.date}`}>
					<DayBand
						id={`plan-day-${day.date}`}
						level="h2"
						title={day.title}
						sub={day.subtitle}
						count={day.meals.length}
					/>
					<DayRows rows={day.meals} label={day.title} />
				</section>
			))}
		</ListMotion>
	)
}
