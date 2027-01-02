// The Plan's days, on every width: a day's name and date with a + to add a meal, then its meals. Upcoming
// has the seven days the stickers show, an empty one as a clean plate that takes a dinner, then the days
// with meals further on; History has its days newest first. Filtered, only days with matches.
import { type ReactNode, useMemo } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { Icon } from "@/design-system/icons/Icon"
import { buttonVariants } from "@/design-system/primitives/button"
import { useInHand } from "@/lib/cook-in-hand"
import { type Day, dayDate, dayLabel, monthDay, relativeDay } from "@/lib/days"
import { useReadyToCook } from "../data"
import { cookHref } from "../links"
import { type HistoryDay, movingKey, type PlanMeal } from "../rows"
import { PlanLink, usePlanHost } from "./context"
import { READING } from "./layout"
import { byDay, listedDays } from "./listed-days"
import { MealRow } from "./MealRow"
import { PlanAheadNote } from "./PlanAheadNote"

type Glow = (row: PlanMeal) => number | null

export function DayHeading({
	id,
	title,
	sub,
	day,
	level = "h3",
}: {
	id: string
	title: string
	sub: string
	/** The day a meal is added on from the heading's +. */
	day?: Day
	level?: "h2" | "h3"
}) {
	const host = usePlanHost()
	const Heading = level
	return (
		<div
			{...listItem(`#${id}`)}
			className="bg-background px-xl pt-xl desktop:sticky desktop:top-(--header-height) desktop:z-[1] desktop:px-lg desktop:pt-sm"
		>
			<div className={cn("flex min-h-(--touch-target) items-center desktop:min-h-8", READING)}>
				<Heading id={id} className="flex min-w-0 flex-1 items-baseline gap-sm truncate">
					<span className="text-section text-label-primary">{title}</span>
					<span className="text-subtitle text-label-secondary">{sub}</span>
				</Heading>
				{day ? (
					<IconButton
						icon="add"
						size="adaptive"
						aria-label={`Add a meal on ${title}`}
						onClick={() => host.openAddMeal({ date: day })}
						className="-mr-2.5 text-label-secondary hover:text-label-primary desktop:-mr-0.75"
					/>
				) : null}
			</div>
		</div>
	)
}

export function DayRows({
	rows,
	label,
	withDay,
	glow,
}: {
	rows: PlanMeal[]
	label: string
	/** The rows are of several days, and each says its own. */
	withDay?: boolean
	glow?: Glow
}) {
	return (
		<ul aria-label={label} className="flex flex-col desktop:pb-sm">
			{rows.map((row) => (
				<li key={row.key} {...listItem(movingKey(row))}>
					<MealRow row={row} withDay={withDay} changedAt={glow?.(row) ?? null} />
				</li>
			))}
		</ul>
	)
}

/** An open evening: a clean plate, and a press puts a dinner on it. */
function OpenDay({ day, title }: { day: Day; title: string }) {
	const host = usePlanHost()
	return (
		<button
			type="button"
			{...listItem(`#empty ${day}`)}
			aria-label={`${title}: nothing planned. Add a meal`}
			onClick={() => host.openAddMeal({ date: day })}
			className={cn(
				"press-row flex cursor-pointer items-center gap-lg rounded-row py-2.5 pl-xl text-left text-subtitle text-label-secondary outline-offset-[-2px]",
				"desktop:mx-sm desktop:mb-sm desktop:w-[calc(100%-2*var(--spacing-sm))] desktop:gap-row-gap desktop:py-sm desktop:pl-sm",
				READING,
			)}
		>
			<img
				src="/art/table/plate.webp"
				alt=""
				loading="lazy"
				className="size-17 object-contain p-1.5 opacity-80 desktop:size-10 desktop:p-0.5"
			/>
			Nothing planned
		</button>
	)
}

/**
 * Tonight's dinner has its Cook right under it, unless it stands beside the list with its own, or is in
 * hand: its pill leads back, on this page as on any other.
 */
function CookTonight({ rows }: { rows: PlanMeal[] }) {
	const { eveningBeside } = usePlanHost()
	const dinner = rows.find((row) => row.mealType === "dinner" && row.status === "planned")
	const inHand = useInHand(dinner ?? {})
	const href = dinner && !eveningBeside && !inHand ? cookHref(dinner) : undefined
	useReadyToCook(href ? dinner : undefined)
	if (!href) return null
	return (
		<div {...listItem("#cook")} className="px-xl pt-sm desktop:px-lg desktop:pb-sm">
			<PlanLink
				href={href}
				className={cn(
					buttonVariants({ variant: "affirmative" }),
					"min-h-14.5 w-full gap-sm rounded-capsule desktop:min-h-11 desktop:w-auto desktop:px-xl",
				)}
			>
				<Icon name="play" active />
				Cook
			</PlanLink>
		</div>
	)
}

/** What is where, for ListMotion: each day's name, then its meals or its open plate. */
const orderOf = (id: string, day: Day, rows: PlanMeal[]) => [
	`#${id}`,
	...(rows.length ? rows.map(movingKey) : [`#empty ${day}`]),
]

const LIST = "flex flex-col pb-xxl"

export function UpcomingDays({
	rows,
	filtered,
	glow,
	after,
	ended,
	through,
}: {
	/** Today's and later meals, after filters. */
	rows: PlanMeal[]
	filtered: boolean
	glow?: Glow
	after: ReactNode // under the last day: widening the window, or its Retry
	/** The Plan has looked all the way out: the list has an end to show. */
	ended: boolean
	/** The last day loaded: another week is drawn as it comes, without moving in. */
	through: Day
}) {
	const { today } = usePlanHost()
	const meals = useMemo(() => byDay(rows, today), [rows, today])
	const days = listedDays(today, meals, filtered)
	const last = ended && !filtered ? days.at(-1) : undefined
	const order = [
		...days.flatMap((day) => orderOf(`plan-day-${day}`, day, meals.get(day) ?? [])),
		...(last ? ["#plan-ahead"] : []),
	]
	return (
		<ListMotion order={order} scope={through} className={LIST}>
			{days.map((day) => {
				// "Wednesday 7 October" within the week, "Tue 20 October" beyond it.
				const title = dayLabel(day, today)
				const own = meals.get(day) ?? []
				const sub =
					day === today ? dayDate(day) : title === relativeDay(day, today) ? monthDay(day) : ""
				return (
					<section key={day} aria-labelledby={`plan-day-${day}`}>
						<DayHeading id={`plan-day-${day}`} level="h2" title={title} sub={sub} day={day} />
						{own.length ? (
							<DayRows rows={own} label={title} glow={glow} />
						) : (
							<OpenDay day={day} title={title} />
						)}
						{day === today ? <CookTonight rows={own} /> : null}
					</section>
				)
			})}
			{after}
			{last ? <PlanAheadNote after={dayLabel(last, today)} /> : null}
		</ListMotion>
	)
}

export function PastDays({ days }: { days: HistoryDay[] }) {
	const order = days.flatMap((day) => orderOf(`plan-day-${day.date}`, day.date, day.meals))
	return (
		<ListMotion order={order} className={LIST}>
			{days.map((day) => (
				<section key={day.date} aria-labelledby={`plan-day-${day.date}`}>
					<DayHeading id={`plan-day-${day.date}`} level="h2" title={day.title} sub={day.subtitle} />
					<DayRows rows={day.meals} label={day.title} />
				</section>
			))}
		</ListMotion>
	)
}
