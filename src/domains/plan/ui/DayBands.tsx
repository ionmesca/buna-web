// Upcoming and History on a wide window (web prototype planUpcoming, planHistory and mealRowD):
// one sticky band per day (its name, date, dish count, and a + that adds a meal on that day), and
// one-line rows under it. Upcoming shows every day of the next six, an empty one as "Nothing planned
// · Add a meal", then only the days with meals; it ends on "Nothing planned after …" and the ask to
// plan ahead. Filtered, only the days with matches show. A phone keeps native's groups (PlanList).

import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { PenMark } from "@/design-system/components/Handwriting"
import { IconButton } from "@/design-system/components/IconButton"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { Icon } from "@/design-system/icons/Icon"
import { addDays, type Day, dayDate, dayLabel, monthDay, relativeDay } from "../days"
import { movingKey, type PlanMeal } from "../rows"
import { usePlanHost } from "./context"
import { READING } from "./layout"
import { MealRow } from "./MealRow"

const GUTTER = "pl-lg" // a band's words, an empty day and the end note start where a row's do
const ALWAYS = 5 // days after today that always show, empty or not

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
		<div
			{...listItem(`#${id}`)}
			className={cn(
				"group/band sticky top-(--header-height) z-[1] h-(--band-height) bg-bg-band",
				"shadow-[inset_0_var(--hairline)_0_var(--color-separator),inset_0_calc(var(--hairline)*-1)_0_var(--color-separator)]",
			)}
		>
			{/* The same lanes as a row (MealRow): the count ends where the times end, and the + stands
			    over the status circles. */}
			<div className={cn("flex h-full items-center pr-md", GUTTER, READING)}>
				<Heading
					id={id}
					className={cn(
						"flex min-w-0 flex-1 items-baseline gap-sm",
						level === "h2" ? "overflow-visible" : "truncate",
					)}
				>
					<span className="relative text-subtitle-strong text-label-primary">
						{title}
						{level === "h2" ? (
							<PenMark
								name="underline"
								stretch
								weight={2.25}
								draw
								delay={300}
								duration={380}
								className="absolute -right-1 -bottom-[7px] -left-0.5 h-[7px] text-logo"
							/>
						) : null}
					</span>
					<span className="text-subtitle text-label-secondary">{sub}</span>
				</Heading>
				<span className="tabular shrink-0 text-subtitle text-label-secondary">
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
			{/* Past the slot and photo columns, where a row's title would be. */}
			<span aria-hidden="true" className="w-5 shrink-0 @2xl/plan:w-28" />
			<span aria-hidden="true" className="w-7 shrink-0" />
			<span className="text-label-secondary">Nothing planned</span>
			<button
				type="button"
				aria-label={`Add a meal on ${title}`}
				onClick={() => host.openAddMeal({ date: day })}
				className="cursor-pointer text-label-primary underline decoration-separator underline-offset-2 hover:decoration-current"
			>
				Add a meal
			</button>
		</p>
	)
}

type Glow = (row: PlanMeal) => number | null

function byDay(rows: PlanMeal[]): Map<Day, PlanMeal[]> {
	const days = new Map<Day, PlanMeal[]>()
	for (const row of rows) days.set(row.date, [...(days.get(row.date) ?? []), row])
	return days
}

/** The days that get a band: every one of the next six (unless filtered), then those with meals. */
function bandDays(today: Day, meals: Map<Day, PlanMeal[]>, filtered: boolean): Day[] {
	const near = filtered ? [] : Array.from({ length: ALWAYS }, (_, i) => addDays(today, i + 1))
	return [...new Set([...near, ...meals.keys()])].filter((day) => day > today).sort()
}

/** What is where, for ListMotion: each day's band, then its meals or its empty line. */
const bandOrder = (id: string, day: Day, rows: PlanMeal[]) => [
	`#${id}`,
	...(rows.length ? rows.map(movingKey) : [`#empty ${day}`]),
]

/** Under the last day: nothing is planned after it, and the agent can plan ahead. */
function PlanAheadNote({ after }: { after: string }) {
	const { askAgent } = usePlanHost()
	return (
		<div
			{...listItem("#plan-ahead")}
			className={cn("flex items-center gap-sm pt-lg pb-sm text-subtitle", GUTTER)}
		>
			<Icon name="plan" size="sm" className="text-label-secondary" />
			<span className="text-label-secondary">Nothing planned after {after}</span>
			<button
				type="button"
				onClick={askAgent}
				className="cursor-pointer text-action-ordinary underline underline-offset-2"
			>
				Ask Buna to plan ahead
			</button>
		</div>
	)
}

export function UpcomingBands({
	today: todayRows,
	upcoming,
	filtered,
	glow,
	after,
	through,
}: {
	/** The last day loaded: another week is drawn as it comes, without moving in. */
	through: Day
	today: PlanMeal[]
	upcoming: PlanMeal[]
	filtered: boolean
	glow?: Glow
	after: ReactNode // under the last day: widening the window, or its Retry
}) {
	const { today } = usePlanHost()
	const meals = byDay(upcoming)
	const days = bandDays(today, meals, filtered)
	const last = days.at(-1)
	const showsToday = todayRows.length > 0 || !filtered
	const order = [
		...(showsToday ? bandOrder("plan-today", today, todayRows) : []),
		...days.flatMap((day) => bandOrder(`plan-band-${day}`, day, meals.get(day) ?? [])),
		"#plan-ahead",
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
				{last && !filtered ? <PlanAheadNote after={dayLabel(last, today)} /> : null}
				{after}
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
