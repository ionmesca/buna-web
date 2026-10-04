// Upcoming and History on a wide window (web prototype planUpcoming, planHistory and mealRowD):
// one sticky band per day (its name, date, dish count, and a + that adds a meal on that day), and
// one-line rows under it. Upcoming shows every day of the next six, an empty one as "Nothing planned
// · Add a meal", then only the days with meals; it ends on "Nothing planned after …" and the ask to
// plan ahead. Filtered, only the days with matches show. A phone keeps native's groups (PlanList).
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { addDays, type Day, dayDate, dayLabel, monthDay, relativeDay } from "../days"
import type { PlanMeal } from "../rows"
import { usePlanHost } from "./context"
import { MealRow } from "./MealRow"

const GUTTER = "pr-md pl-lg"
/** Days that always show, empty or not: today and the five after it. */
const ALWAYS = 5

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
			className={cn(
				"group/band sticky top-(--header-height) z-[1] flex h-[34px] items-center gap-sm bg-bg-band",
				"shadow-[inset_0_var(--hairline)_0_var(--color-separator),inset_0_calc(var(--hairline)*-1)_0_var(--color-separator)]",
				GUTTER,
			)}
		>
			<Heading id={id} className="flex min-w-0 items-baseline gap-sm truncate">
				<span className="text-subtitle-strong text-label-primary">{title}</span>
				<span className="text-subtitle text-label-secondary">{sub}</span>
			</Heading>
			<span className="grow" />
			{count ? (
				<span className="tabular text-subtitle text-label-secondary">
					{count === 1 ? "1 dish" : `${count} dishes`}
				</span>
			) : null}
			{day ? (
				<button
					type="button"
					aria-label={`Add a meal on ${title}`}
					onClick={() => host.openAddMeal({ date: day })}
					className={cn(
						"grid size-6 cursor-pointer place-items-center rounded-chip text-label-secondary",
						"hover:bg-fill-hover hover:text-label-primary",
						"pointer-fine:opacity-0 pointer-fine:group-hover/band:opacity-100 pointer-fine:focus-visible:opacity-100",
					)}
				>
					<Icon name="add" size="sm" />
				</button>
			) : null}
		</div>
	)
}

function DayRows({ rows, label, glow }: { rows: PlanMeal[]; label: string; glow?: Glow }) {
	return (
		<ul aria-label={label} className="flex flex-col py-xs">
			{rows.map((row) => (
				<li key={row.key}>
					<MealRow row={row} dense changedAt={glow?.(row) ?? null} />
				</li>
			))}
		</ul>
	)
}

function EmptyDay({ day, title }: { day: Day; title: string }) {
	const host = usePlanHost()
	return (
		<p className={cn("flex h-11 items-center gap-md text-subtitle", GUTTER)}>
			{/* Under the photo column, as a row's title would be. */}
			<span aria-hidden="true" className="w-5 shrink-0 @2xl/plan:w-28" />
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

function EndNote({ children }: { children: ReactNode }) {
	return (
		<div className={cn("flex items-center gap-md pt-lg pb-sm text-subtitle", GUTTER)}>
			<Icon name="plan" size="sm" className="text-label-secondary" />
			{children}
		</div>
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

/** Under the last day: nothing is planned after it, and the agent can plan ahead. */
function PlanAheadNote({ after }: { after: string }) {
	const { askAgent } = usePlanHost()
	return (
		<EndNote>
			<span className="text-label-secondary">Nothing planned after {after}</span>
			<button
				type="button"
				onClick={askAgent}
				className="cursor-pointer text-action-ordinary underline underline-offset-2"
			>
				Ask Buna to plan ahead
			</button>
		</EndNote>
	)
}

export function UpcomingBands({
	today: todayRows,
	upcoming,
	filtered,
	glow,
	after,
}: {
	today: PlanMeal[]
	upcoming: PlanMeal[]
	filtered: boolean
	glow?: Glow
	/** Under the last day: widening the window, or its Retry. */
	after: ReactNode
}) {
	const { today } = usePlanHost()
	const meals = byDay(upcoming)
	const days = bandDays(today, meals, filtered)
	const last = days.at(-1)
	return (
		<div className="@container/plan flex flex-col pb-xxl">
			{todayRows.length || !filtered ? (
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
		</div>
	)
}

/** History on a wide window: the same bands, newest day first. */
export function HistoryBands({
	days,
}: {
	days: Array<{ date: Day; title: string; subtitle: string; meals: PlanMeal[] }>
}) {
	return (
		<div className="@container/plan flex flex-col pb-xxl">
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
			<EndNote>
				<span className="text-label-secondary">Cooked and skipped meals collect here.</span>
			</EndNote>
		</div>
	)
}
